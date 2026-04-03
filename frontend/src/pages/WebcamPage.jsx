import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

import { detectLiveFrame } from "../api/client";

const CAPTURE_WIDTH = 224;
const CAPTURE_HEIGHT = 224;
const REQUEST_INTERVAL_MS = 1200;

function WebcamPage() {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const timerRef = useRef(null);
  const streamRef = useRef(null);
  const inFlightRef = useRef(false);

  const [isCameraOn, setIsCameraOn] = useState(false);
  const [status, setStatus] = useState("Idle");
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  const stopLoop = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const stopCamera = useCallback(() => {
    stopLoop();
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsCameraOn(false);
    setStatus("Camera stopped");
  }, [stopLoop]);

  const captureAndDetect = async () => {
    if (inFlightRef.current || !videoRef.current || !canvasRef.current) {
      return;
    }

    const video = videoRef.current;
    if (video.readyState < 2) {
      return;
    }

    inFlightRef.current = true;
    setStatus("Analyzing live frame...");

    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d", { willReadFrequently: false });
    if (!ctx) {
      inFlightRef.current = false;
      return;
    }

    canvas.width = CAPTURE_WIDTH;
    canvas.height = CAPTURE_HEIGHT;
    ctx.drawImage(video, 0, 0, CAPTURE_WIDTH, CAPTURE_HEIGHT);

    const blob = await new Promise((resolve) => {
      canvas.toBlob((frameBlob) => resolve(frameBlob), "image/jpeg", 0.72);
    });

    if (!blob) {
      inFlightRef.current = false;
      return;
    }

    try {
      const data = await detectLiveFrame(blob);
      setResult(data);
      setError("");
      setStatus("Live detection active");
    } catch (err) {
      setError(err.message || "Live detection failed");
      setStatus("Error while detecting");
    } finally {
      inFlightRef.current = false;
    }
  };

  const startCamera = async () => {
    try {
      setError("");
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640 },
          height: { ideal: 360 },
          frameRate: { ideal: 15, max: 24 }
        },
        audio: false
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      setIsCameraOn(true);
      setStatus("Live detection active");

      stopLoop();
      timerRef.current = setInterval(captureAndDetect, REQUEST_INTERVAL_MS);
    } catch {
      setError("Unable to access webcam. Please allow camera permission.");
      setStatus("Camera permission required");
    }
  };

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const confidence = result ? Math.max(0, Math.min(1, Number(result.confidence))) : 0;
  const confidencePercent = (confidence * 100).toFixed(2);
  const isFake = String(result?.prediction || "").toLowerCase().includes("fake");

  return (
    <main className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-slate-100 px-4 py-10">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Real-Time Mode</p>
            <h1 className="text-2xl font-bold text-slate-900 md:text-3xl">Webcam Deepfake Detection</h1>
          </div>
          <Link
            to="/"
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
          >
            Back to Upload
          </Link>
        </div>

        <section className="grid gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="relative overflow-hidden rounded-xl bg-black">
              <video ref={videoRef} className="h-[300px] w-full object-cover" playsInline muted autoPlay />
              <div className="absolute left-3 top-3 rounded-full bg-black/70 px-3 py-1 text-xs font-semibold text-white">
                {isCameraOn ? "LIVE" : "OFF"}
              </div>
            </div>

            <div className="mt-4 flex gap-3">
              {!isCameraOn ? (
                <button
                  type="button"
                  onClick={startCamera}
                  className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-700"
                >
                  Start Webcam
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopCamera}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
                >
                  Stop Webcam
                </button>
              )}
              <p className="self-center text-sm text-slate-500">{status}</p>
            </div>

            {error && <p className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-semibold text-slate-900">Live Result</h2>

            {result ? (
              <div className="mt-4 space-y-3">
                <div className={`inline-flex rounded-full px-3 py-1 text-sm font-semibold ${isFake ? "bg-rose-100 text-rose-700" : "bg-emerald-100 text-emerald-700"}`}>
                  {result.prediction}
                </div>

                <p className="text-sm text-slate-700">
                  Confidence: <span className="font-semibold">{confidencePercent}%</span>
                </p>

                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                  <div className="h-full rounded-full bg-slate-900" style={{ width: `${confidencePercent}%` }} />
                </div>

                <p className="text-xs text-slate-500">Backend latency: {result.processingMs.toFixed(0)} ms</p>
                <p className="text-xs text-slate-500">
                  Performance mode: frame downscale to 224x224, JPEG compression, and one-request-at-a-time queue.
                </p>
              </div>
            ) : (
              <p className="mt-4 text-sm text-slate-500">Start webcam to begin live frame detection.</p>
            )}
          </div>
        </section>

        <canvas ref={canvasRef} className="hidden" />
      </div>
    </main>
  );
}

export default WebcamPage;
