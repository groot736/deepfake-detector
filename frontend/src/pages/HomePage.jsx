import UploadForm from "../components/UploadForm";
import ResultCard from "../components/ResultCard";
import { useDeepfakeDetection } from "../hooks/useDeepfakeDetection";
import { Link } from "react-router-dom";

function HomePage() {
  const { loading, result, error, runDetection } = useDeepfakeDetection();

  return (
    <main className="relative min-h-screen overflow-hidden bg-gradient-to-b from-slate-50 via-white to-slate-100 px-4 py-12">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-64 bg-[radial-gradient(circle_at_center,_rgba(56,189,248,0.15),transparent_65%)]" />

      <div className="relative mx-auto max-w-5xl">
        <div className="mb-4 flex flex-wrap justify-end gap-2">
          <a className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white" href="/studio/index.html">Open frame inspector ↗</a>
          <Link
            to="/webcam"
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
          >
            Live Webcam
          </Link>
          <Link
            to="/history"
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
          >
            View History
          </Link>
        </div>

        <header className="mb-10 analysis-hero">
          <p className="mb-3 inline-flex rounded-full border border-sky-200 bg-sky-50 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-sky-700">
            Media analysis · Prototype
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 md:text-5xl">
            Deepfake Detector
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-slate-600 md:text-base">
            This prototype uses frame brightness and image gradients. Its scores cannot establish authenticity. Open the frame inspector to examine local images or video without an upload.
          </p>
        </header>

        <section className="grid gap-6 md:grid-cols-2">
          <UploadForm onSubmit={runDetection} loading={loading} />
          <div className="space-y-3">
            {error && (
              <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                {error}
              </div>
            )}
            <ResultCard result={result} loading={loading} />
          </div>
        </section>
      </div>
    </main>
  );
}

export default HomePage;
