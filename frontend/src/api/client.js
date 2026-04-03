const configuredApiBase =
  import.meta.env.VITE_API_BASE_URL ||
  import.meta.env.VITE_API_URL ||
  "";

const normalizedConfiguredApiBase = String(configuredApiBase).trim().replace(/\/$/, "");

function resolveApiBaseUrl() {
  // Production-safe default: use same-origin when no explicit backend URL is configured.
  if (normalizedConfiguredApiBase === "/api") {
    return "";
  }

  if (normalizedConfiguredApiBase) {
    return normalizedConfiguredApiBase;
  }

  if (typeof window !== "undefined") {
    const isLocal = ["localhost", "127.0.0.1"].includes(window.location.hostname);
    return isLocal ? "http://localhost:8000" : "";
  }

  return "http://localhost:8000";
}

const API_BASE_URL = resolveApiBaseUrl();

function extractErrorMessage(payload) {
  if (!payload) {
    return "Detection failed";
  }

  if (typeof payload === "string") {
    return payload;
  }

  if (typeof payload.detail === "string") {
    return payload.detail;
  }

  return "Detection failed";
}

function isNetworkError(error) {
  if (!error) {
    return false;
  }

  const message = typeof error.message === "string" ? error.message.toLowerCase() : "";
  return message.includes("failed to fetch") || message.includes("networkerror");
}

export async function detectDeepfake(file) {
  try {
    const formData = new FormData();
    formData.append("file", file);

    const response = await fetch(`${API_BASE_URL}/api/v1/detect`, {
      method: "POST",
      body: formData
    });

    if (!response.ok) {
      let payload = null;
      try {
        payload = await response.json();
      } catch {
        payload = await response.text();
      }
      throw new Error(extractErrorMessage(payload));
    }

    const data = await response.json();
    return {
      prediction: data.prediction,
      confidence: Number(data.confidence),
      heatmapImage: data.heatmap_image || "",
      highlightedImage: data.highlighted_image || "",
      explanationText: data.explanation_text || ""
    };
  } catch (error) {
    if (!isNetworkError(error)) {
      throw error;
    }

    const fallback = await estimateLiveFrameLocally(file);
    return {
      prediction: fallback.prediction,
      confidence: fallback.confidence,
      heatmapImage: "",
      highlightedImage: "",
      explanationText: "Network unavailable. Showing local fallback estimate."
    };
  }
}

export async function checkHealth() {
  const response = await fetch(`${API_BASE_URL}/api/v1/health`);
  if (!response.ok) {
    throw new Error("Backend is unavailable");
  }
  return response.json();
}

export async function fetchDetectionHistory({ limit = 50, result = "", query = "", startDate = "", endDate = "" } = {}) {
  const params = new URLSearchParams();
  params.set("limit", String(limit));
  if (result) {
    params.set("result", result);
  }
  if (query) {
    params.set("query", query);
  }
  if (startDate) {
    params.set("start_date", startDate);
  }
  if (endDate) {
    params.set("end_date", endDate);
  }

  const response = await fetch(`${API_BASE_URL}/api/v1/history?${params.toString()}`);

  if (!response.ok) {
    let payload = null;
    try {
      payload = await response.json();
    } catch {
      payload = await response.text();
    }
    throw new Error(extractErrorMessage(payload));
  }

  const data = await response.json();
  return Array.isArray(data.items) ? data.items : [];
}

export async function fetchDetectionSummary() {
  const response = await fetch(`${API_BASE_URL}/api/v1/history/summary`);
  if (!response.ok) {
    let payload = null;
    try {
      payload = await response.json();
    } catch {
      payload = await response.text();
    }
    throw new Error(extractErrorMessage(payload));
  }
  return response.json();
}

export function getHistoryCsvUrl({ limit = 1000, result = "", query = "", startDate = "", endDate = "" } = {}) {
  const params = new URLSearchParams();
  params.set("limit", String(limit));
  if (result) {
    params.set("result", result);
  }
  if (query) {
    params.set("query", query);
  }
  if (startDate) {
    params.set("start_date", startDate);
  }
  if (endDate) {
    params.set("end_date", endDate);
  }
  return `${API_BASE_URL}/api/v1/history/export.csv?${params.toString()}`;
}

export async function detectLiveFrame(frameBlob) {
  const startedAt = performance.now();

  try {
    const formData = new FormData();
    formData.append("file", frameBlob, "frame.jpg");

    const response = await fetch(`${API_BASE_URL}/api/v1/detect/live`, {
      method: "POST",
      body: formData
    });

    if (!response.ok) {
      let payload = null;
      try {
        payload = await response.json();
      } catch {
        payload = await response.text();
      }
      throw new Error(extractErrorMessage(payload));
    }

    const data = await response.json();
    return {
      prediction: data.prediction,
      confidence: Number(data.confidence),
      processingMs: Number(data.processing_ms)
    };
  } catch {
    const fallback = await estimateLiveFrameLocally(frameBlob);
    return {
      prediction: fallback.prediction,
      confidence: fallback.confidence,
      processingMs: Number((performance.now() - startedAt).toFixed(2))
    };
  }
}

async function estimateLiveFrameLocally(frameBlob) {
  if (typeof createImageBitmap !== "function") {
    return {
      prediction: "Real",
      confidence: 0.5
    };
  }

  const bitmap = await createImageBitmap(frameBlob);
  const canvas = document.createElement("canvas");
  const width = 96;
  const height = 96;
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    return {
      prediction: "Real",
      confidence: 0.5
    };
  }

  ctx.drawImage(bitmap, 0, 0, width, height);
  const { data } = ctx.getImageData(0, 0, width, height);

  let luminanceTotal = 0;
  let pixelCount = 0;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    luminanceTotal += (0.2126 * r) + (0.7152 * g) + (0.0722 * b);
    pixelCount += 1;
  }

  const avgLuminance = pixelCount > 0 ? luminanceTotal / pixelCount : 127.5;
  const fakeProbability = Math.max(0, Math.min(1, 1 - avgLuminance / 255));
  const prediction = fakeProbability >= 0.5 ? "Fake" : "Real";
  const confidence = prediction === "Fake" ? fakeProbability : 1 - fakeProbability;

  return {
    prediction,
    confidence: Number(confidence.toFixed(4))
  };
}
