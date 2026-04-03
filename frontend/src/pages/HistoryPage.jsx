import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { fetchDetectionHistory, fetchDetectionSummary, getHistoryCsvUrl } from "../api/client";

function toDateInputValue(date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function HistoryPage() {
  const [items, setItems] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [resultFilter, setResultFilter] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [sortBy, setSortBy] = useState("created_at");
  const [sortDirection, setSortDirection] = useState("desc");
  const [page, setPage] = useState(1);

  const pageSize = 10;

  const buildFilterParams = useCallback(() => ({
    limit: 500,
    result: resultFilter,
    query,
    startDate: startDate ? new Date(startDate).toISOString() : "",
    endDate: endDate ? new Date(`${endDate}T23:59:59`).toISOString() : ""
  }), [resultFilter, query, startDate, endDate]);

  const sortItems = useCallback((historyItems) => {
    const sorted = [...historyItems];
    sorted.sort((a, b) => {
      let left = a[sortBy];
      let right = b[sortBy];

      if (sortBy === "confidence") {
        left = Number(left) || 0;
        right = Number(right) || 0;
      }

      if (sortBy === "created_at") {
        left = new Date(left).getTime();
        right = new Date(right).getTime();
      }

      if (typeof left === "string") {
        left = left.toLowerCase();
      }
      if (typeof right === "string") {
        right = right.toLowerCase();
      }

      if (left < right) {
        return sortDirection === "asc" ? -1 : 1;
      }
      if (left > right) {
        return sortDirection === "asc" ? 1 : -1;
      }
      return 0;
    });
    return sorted;
  }, [sortBy, sortDirection]);

  const sortedItems = useMemo(() => sortItems(items), [items, sortItems]);
  const totalPages = Math.max(1, Math.ceil(sortedItems.length / pageSize));
  const pagedItems = useMemo(() => {
    const startIndex = (page - 1) * pageSize;
    return sortedItems.slice(startIndex, startIndex + pageSize);
  }, [sortedItems, page]);

  const trendData = useMemo(() => {
    const days = [];
    const now = new Date();
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      days.push({
        key: d.toISOString().slice(0, 10),
        label: d.toLocaleDateString(undefined, { weekday: "short" }),
        real: 0,
        fake: 0
      });
    }

    const indexMap = new Map(days.map((day, idx) => [day.key, idx]));
    for (const item of items) {
      const key = String(item.created_at || "").slice(0, 10);
      const idx = indexMap.get(key);
      if (idx === undefined) {
        continue;
      }
      const isFake = String(item.result).toLowerCase().includes("fake");
      if (isFake) {
        days[idx].fake += 1;
      } else {
        days[idx].real += 1;
      }
    }
    return days;
  }, [items]);

  const handleSort = (field) => {
    setPage(1);
    if (sortBy === field) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
      return;
    }
    setSortBy(field);
    setSortDirection(field === "created_at" ? "desc" : "asc");
  };

  const getSortIndicator = (field) => {
    if (sortBy !== field) {
      return "";
    }
    return sortDirection === "asc" ? " \u2191" : " \u2193";
  };

  const pageNumbers = useMemo(() => {
    const maxButtons = 5;
    let start = Math.max(1, page - 2);
    let end = Math.min(totalPages, start + maxButtons - 1);

    if (end - start < maxButtons - 1) {
      start = Math.max(1, end - maxButtons + 1);
    }

    const pages = [];
    for (let p = start; p <= end; p += 1) {
      pages.push(p);
    }
    return pages;
  }, [page, totalPages]);

  const hasActiveFilters = useMemo(
    () => Boolean(query || resultFilter || startDate || endDate),
    [query, resultFilter, startDate, endDate]
  );

  const setLastDaysRange = useCallback((days) => {
    const now = new Date();
    const start = new Date(now);
    start.setDate(now.getDate() - (days - 1));

    setStartDate(toDateInputValue(start));
    setEndDate(toDateInputValue(now));
  }, []);

  const clearFilters = useCallback(() => {
    setQuery("");
    setResultFilter("");
    setStartDate("");
    setEndDate("");
  }, []);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const [history, summaryData] = await Promise.all([
        fetchDetectionHistory(buildFilterParams()),
        fetchDetectionSummary()
      ]);
      setItems(history);
      setSummary(summaryData);
      setPage(1);
    } catch (err) {
      setError(err.message || "Failed to load history");
    } finally {
      setLoading(false);
    }
  }, [buildFilterParams]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <main className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-slate-100 px-4 py-10">
      <div className="mx-auto max-w-5xl">
        <div className="mb-6 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Detection Logs</p>
            <h1 className="text-2xl font-bold text-slate-900 md:text-3xl">History</h1>
          </div>
          <Link
            to="/"
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
          >
            New Detection
          </Link>
        </div>

        <div className="mb-6 grid gap-3 md:grid-cols-5">
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                load();
              }
            }}
            placeholder="Search file name"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          />
          <select
            value={resultFilter}
            onChange={(event) => setResultFilter(event.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">All Results</option>
            <option value="Real">Real</option>
            <option value="Fake">Fake</option>
          </select>
          <input
            type="date"
            value={startDate}
            onChange={(event) => setStartDate(event.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          />
          <input
            type="date"
            value={endDate}
            onChange={(event) => setEndDate(event.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={load}
              className="rounded-lg bg-slate-900 px-3 py-2 text-sm font-semibold text-white transition hover:bg-slate-700"
            >
              Apply
            </button>
            <a
              href={getHistoryCsvUrl(buildFilterParams())}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              CSV
            </a>
          </div>
        </div>

        <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setLastDaysRange(7)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              Last 7 Days
            </button>
            <button
              type="button"
              onClick={() => setLastDaysRange(30)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              Last 30 Days
            </button>
            <button
              type="button"
              onClick={clearFilters}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              Clear Filters
            </button>
          </div>

          <div className="text-xs text-slate-500">
            Showing {sortedItems.length} records
            {summary ? ` / ${summary.total_detections} total` : ""}
            {hasActiveFilters ? " (filtered)" : ""}
          </div>
        </div>

        {summary && (
          <div className="mb-6 grid gap-3 md:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs uppercase tracking-wider text-slate-500">Total</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">{summary.total_detections}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs uppercase tracking-wider text-slate-500">Real</p>
              <p className="mt-1 text-2xl font-bold text-emerald-700">{summary.real_count}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs uppercase tracking-wider text-slate-500">Fake</p>
              <p className="mt-1 text-2xl font-bold text-rose-700">{summary.fake_count}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs uppercase tracking-wider text-slate-500">Avg Confidence</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">{(Number(summary.average_confidence) * 100).toFixed(1)}%</p>
            </div>
          </div>
        )}

        {!loading && !error && items.length > 0 && (
          <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="mb-3 text-sm font-semibold text-slate-700">Last 7 Days Trend</p>
            <div className="space-y-2">
              {trendData.map((day) => {
                const total = day.real + day.fake;
                const realPct = total > 0 ? (day.real / total) * 100 : 0;
                const fakePct = total > 0 ? (day.fake / total) * 100 : 0;
                return (
                  <div key={day.key} className="grid grid-cols-12 items-center gap-3 text-xs">
                    <p className="col-span-2 text-slate-500">{day.label}</p>
                    <div className="col-span-8 h-3 overflow-hidden rounded-full bg-slate-100">
                      <div className="flex h-full w-full">
                        <div className="h-full bg-emerald-400" style={{ width: `${realPct}%` }} />
                        <div className="h-full bg-rose-400" style={{ width: `${fakePct}%` }} />
                      </div>
                    </div>
                    <p className="col-span-2 text-right text-slate-500">{total}</p>
                  </div>
                );
              })}
            </div>
            <div className="mt-3 flex items-center gap-4 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-emerald-400" />Real</span>
              <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-rose-400" />Fake</span>
            </div>
          </div>
        )}

        {loading && (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">Loading history...</div>
        )}

        {error && !loading && (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>
        )}

        {!loading && !error && items.length === 0 && (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-600">
            No detection history found yet.
          </div>
        )}

        {!loading && !error && sortedItems.length > 0 && (
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="grid grid-cols-12 border-b border-slate-200 bg-slate-50 px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <button type="button" onClick={() => handleSort("file_name")} className="col-span-5 text-left">File{getSortIndicator("file_name")}</button>
              <button type="button" onClick={() => handleSort("result")} className="col-span-2 text-left">Result{getSortIndicator("result")}</button>
              <button type="button" onClick={() => handleSort("confidence")} className="col-span-2 text-left">Confidence{getSortIndicator("confidence")}</button>
              <button type="button" onClick={() => handleSort("created_at")} className="col-span-3 text-left">Detected At{getSortIndicator("created_at")}</button>
            </div>

            <div className="divide-y divide-slate-100">
              {pagedItems.map((item, index) => {
                const confidence = Number(item.confidence);
                const normalized = confidence > 1 ? confidence / 100 : confidence;
                const confidencePct = `${(normalized * 100).toFixed(2)}%`;
                const isFake = String(item.result).toLowerCase().includes("fake");
                const timestamp = new Date(item.created_at).toLocaleString();

                return (
                  <div key={`${item.file_name}-${item.created_at}-${index}`} className="grid grid-cols-12 px-4 py-3 text-sm text-slate-700">
                    <p className="col-span-5 truncate pr-3" title={item.file_name}>{item.file_name}</p>
                    <div className="col-span-2">
                      <span className={`rounded-full px-2 py-1 text-xs font-semibold ${isFake ? "bg-rose-100 text-rose-700" : "bg-emerald-100 text-emerald-700"}`}>
                        {item.result}
                      </span>
                    </div>
                    <p className="col-span-2">{confidencePct}</p>
                    <p className="col-span-3 text-slate-500">{timestamp}</p>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-3 text-sm">
              <p className="text-slate-500">Page {page} of {totalPages}</p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                  disabled={page <= 1}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Prev
                </button>
                {pageNumbers.map((pageNumber) => (
                  <button
                    key={pageNumber}
                    type="button"
                    onClick={() => setPage(pageNumber)}
                    className={`rounded-lg border px-3 py-1.5 text-sm font-medium transition ${
                      page === pageNumber
                        ? "border-slate-900 bg-slate-900 text-white"
                        : "border-slate-300 bg-white text-slate-700"
                    }`}
                  >
                    {pageNumber}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
                  disabled={page >= totalPages}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

export default HistoryPage;
