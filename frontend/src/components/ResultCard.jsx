function ResultCard({ result, loading }) {
  if (loading) {
    return (
      <div className="rounded-3xl border border-slate-200 bg-white/80 p-6 shadow-xl shadow-slate-200/40 backdrop-blur">
        <div className="flex items-center gap-3">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-slate-700 border-t-transparent" />
          <p className="text-sm font-medium text-slate-700">Sampling brightness and gradients…</p>
        </div>
      </div>
    );
  }

  if (!result) {
    return (
      <div className="rounded-3xl border border-dashed border-slate-300 bg-slate-50 p-6 text-sm text-slate-600">
        Upload a media file and click Detect Deepfake to see results.
      </div>
    );
  }

  const normalized = Number(result.confidence) > 1 ? Number(result.confidence) / 100 : Number(result.confidence);
  const safeNormalized = Number.isNaN(normalized) ? 0 : Math.min(Math.max(normalized, 0), 1);
  const confidencePercent = Number(safeNormalized * 100).toFixed(2);
  const isFake = String(result.prediction || "").toLowerCase().includes("fake");
  const label = isFake ? "Darker sample" : "Lighter sample";
  const pillClasses = isFake
    ? "border-rose-200 bg-rose-50 text-rose-700"
    : "border-emerald-200 bg-emerald-50 text-emerald-700";

  return (
    <div className="rounded-3xl border border-slate-200 bg-white/90 p-6 shadow-xl shadow-slate-200/40 backdrop-blur">
      <h2 className="mb-4 text-lg font-semibold text-slate-900">Demo output · brightness rule</h2>
      <div className={`mb-3 inline-flex rounded-full border px-3 py-1 text-sm font-semibold ${pillClasses}`}>
        {label}
      </div>
      <p className="text-sm text-slate-600">
        Heuristic score <span className="font-semibold text-slate-900">{confidencePercent}%</span>
      </p>
      <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-200">
        <div className="h-full rounded-full bg-slate-900" style={{ width: `${confidencePercent}%` }} />
      </div>

      {result.explanationText && (
        <p className="mt-4 rounded-xl bg-slate-50 p-3 text-sm leading-relaxed text-slate-700">
          This rule uses brightness alone. The overlay shows pixel gradients.
        </p>
      )}

      {(result.heatmapImage || result.highlightedImage) && (
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {result.heatmapImage && (
            <div>
              <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Gradient map</p>
              <img
                src={`data:image/png;base64,${result.heatmapImage}`}
                alt="Gradient map"
                className="h-36 w-full rounded-lg border border-slate-200 object-cover"
              />
            </div>
          )}

          {result.highlightedImage && (
            <div>
              <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">High contrast regions</p>
              <img
                src={`data:image/png;base64,${result.highlightedImage}`}
                alt="High contrast regions"
                className="h-36 w-full rounded-lg border border-slate-200 object-cover"
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default ResultCard;
