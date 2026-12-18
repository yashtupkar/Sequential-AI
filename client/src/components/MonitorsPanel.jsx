import { useEffect, useRef, useState } from "react";
import axios from "axios";

const API_BASE = "http://localhost:5000/api/v1/monitors";

export default function MonitorsPanel() {
  const [apiKey, setApiKey] = useState(
    () => localStorage.getItem("sequential_api_key") || ""
  );
  const [monitors, setMonitors] = useState([]);
  const [liveEvents, setLiveEvents] = useState([]);
  const [selectedMonitor, setSelectedMonitor] = useState(null);
  const [runs, setRuns] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [streamConnected, setStreamConnected] = useState(false);
  const streamAbortRef = useRef(null);

  // Create form state
  const [form, setForm] = useState({
    name: "",
    url: "",
    mode: "CONTINUOUS",
    targetType: "AUTO",
    extractionMode: "JSONPATH",
    intervalSeconds: 15,
    cronExpression: "*/5 * * * *",
    selectorOrPath: "",
    prompt: "",
    webhookUrl: "",
  });

  const headers = apiKey ? { "x-api-key": apiKey } : {};

  const saveApiKey = (val) => {
    setApiKey(val);
    localStorage.setItem("sequential_api_key", val);
  };

  const fetchMonitors = async () => {
    if (!apiKey) return;
    setLoading(true);
    setError("");
    try {
      const res = await axios.get(API_BASE, { headers });
      setMonitors(res.data.data || []);
    } catch (err) {
      setError(err.response?.data?.error || "Failed to load monitors");
    } finally {
      setLoading(false);
    }
  };

  const fetchRuns = async (monitorId) => {
    if (!apiKey) return;
    try {
      const res = await axios.get(`${API_BASE}/${monitorId}/runs`, { headers });
      setRuns(res.data.data || []);
    } catch {
      setRuns([]);
    }
  };

  // Connect to org-wide real-time SSE stream using fetch (supports x-api-key header)
  useEffect(() => {
    if (!apiKey) return;
    fetchMonitors();

    const controller = new AbortController();
    streamAbortRef.current = controller;

    (async () => {
      try {
        const response = await fetch(`${API_BASE}/stream`, {
          headers: { "x-api-key": apiKey },
          signal: controller.signal,
        });
        if (!response.ok || !response.body) return;
        setStreamConnected(true);

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split("\n\n");
          buffer = frames.pop() || "";

          for (const frame of frames) {
            const dataLine = frame
              .split("\n")
              .find((l) => l.startsWith("data: "));
            if (!dataLine) continue;
            try {
              const parsed = JSON.parse(dataLine.slice(6));
              setLiveEvents((prev) => [parsed, ...prev].slice(0, 30));
              fetchMonitors();
            } catch {
              // ignore malformed frame
            }
          }
        }
      } catch {
        setStreamConnected(false);
      }
    })();

    return () => {
      controller.abort();
      setStreamConnected(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiKey]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setError("");
    try {
      const extractionConfig = {};
      if (form.extractionMode === "JSONPATH" && form.selectorOrPath) {
        extractionConfig.jsonPath = form.selectorOrPath;
      } else if (form.extractionMode === "CSS_SELECTOR" && form.selectorOrPath) {
        extractionConfig.selector = form.selectorOrPath;
      } else if (form.extractionMode === "LLM_SCHEMA") {
        extractionConfig.prompt =
          form.prompt || "Extract key structured fields from this page.";
      }

      const payload = {
        name: form.name,
        url: form.url,
        mode: form.mode,
        targetType: form.targetType,
        extractionMode: form.extractionMode,
        intervalMs:
          form.mode === "CONTINUOUS"
            ? Number(form.intervalSeconds) * 1000
            : undefined,
        cronExpression:
          form.mode === "SCHEDULED" ? form.cronExpression : undefined,
        extractionConfig,
        webhookUrl: form.webhookUrl || undefined,
      };

      await axios.post(API_BASE, payload, { headers });
      setForm({ ...form, name: "", url: "", selectorOrPath: "", prompt: "" });
      await fetchMonitors();
    } catch (err) {
      setError(err.response?.data?.error || "Failed to create monitor");
    }
  };

  const handleAction = async (id, action) => {
    try {
      if (action === "delete") {
        await axios.delete(`${API_BASE}/${id}`, { headers });
        if (selectedMonitor?.id === id) setSelectedMonitor(null);
      } else {
        await axios.post(`${API_BASE}/${id}/${action}`, {}, { headers });
      }
      await fetchMonitors();
    } catch (err) {
      setError(err.response?.data?.error || `Failed to ${action} monitor`);
    }
  };

  return (
    <div className="space-y-6">
      {/* API Key Bar */}
      <div className="bg-white shadow rounded-lg p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 flex-1 min-w-[260px]">
          <label className="text-xs font-bold uppercase text-gray-500 whitespace-nowrap">
            API Key
          </label>
          <input
            type="password"
            value={apiKey}
            onChange={(e) => saveApiKey(e.target.value)}
            placeholder="Paste your org x-api-key to manage & stream monitors"
            className="w-full border rounded px-3 py-1.5 text-sm font-mono"
          />
        </div>
        <div className="flex items-center gap-3 text-xs font-semibold">
          <span
            className={`px-2.5 py-1 rounded-full ${
              streamConnected
                ? "bg-emerald-100 text-emerald-800"
                : "bg-gray-100 text-gray-600"
            }`}
          >
            {streamConnected ? "SSE Live Connected" : "SSE Disconnected"}
          </span>
          <button
            onClick={fetchMonitors}
            className="bg-indigo-50 text-indigo-700 px-3 py-1.5 rounded hover:bg-indigo-100"
          >
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded text-sm">
          {error}
        </div>
      )}

      {/* Create Monitor Form */}
      <form
        onSubmit={handleCreate}
        className="bg-white shadow rounded-lg p-6 space-y-4"
      >
        <h2 className="text-lg font-bold text-gray-800 border-b pb-2">
          Create URL / Data Monitor
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <input
            required
            placeholder="Monitor Name (e.g. BTC Price)"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="border rounded px-3 py-2 text-sm"
          />
          <input
            required
            type="url"
            placeholder="https://api.example.com/data"
            value={form.url}
            onChange={(e) => setForm({ ...form, url: e.target.value })}
            className="border rounded px-3 py-2 text-sm md:col-span-2"
          />
          <select
            value={form.mode}
            onChange={(e) => setForm({ ...form, mode: e.target.value })}
            className="border rounded px-3 py-2 text-sm"
          >
            <option value="CONTINUOUS">Continuous (High-Frequency)</option>
            <option value="SCHEDULED">Scheduled (Cron)</option>
          </select>
          <select
            value={form.targetType}
            onChange={(e) => setForm({ ...form, targetType: e.target.value })}
            className="border rounded px-3 py-2 text-sm"
          >
            <option value="AUTO">Target: Auto-Detect</option>
            <option value="WEBPAGE">Target: Webpage (HTML/Markdown)</option>
            <option value="JSON_API">Target: JSON / REST API</option>
            <option value="RSS_FEED">Target: RSS / Atom Feed</option>
          </select>
          <select
            value={form.extractionMode}
            onChange={(e) =>
              setForm({ ...form, extractionMode: e.target.value })
            }
            className="border rounded px-3 py-2 text-sm"
          >
            <option value="JSONPATH">Extract: JSONPath (Zero Cost)</option>
            <option value="CSS_SELECTOR">Extract: CSS Selector (Zero Cost)</option>
            <option value="LLM_SCHEMA">Extract: LLM Structured JSON</option>
            <option value="FULL_TEXT">Extract: Full Text / Markdown</option>
          </select>

          {form.mode === "CONTINUOUS" ? (
            <input
              type="number"
              min={5}
              value={form.intervalSeconds}
              onChange={(e) =>
                setForm({ ...form, intervalSeconds: e.target.value })
              }
              placeholder="Interval (seconds)"
              className="border rounded px-3 py-2 text-sm"
            />
          ) : (
            <input
              value={form.cronExpression}
              onChange={(e) =>
                setForm({ ...form, cronExpression: e.target.value })
              }
              placeholder="Cron (e.g. */5 * * * *)"
              className="border rounded px-3 py-2 text-sm font-mono"
            />
          )}

          {form.extractionMode === "LLM_SCHEMA" ? (
            <input
              value={form.prompt}
              onChange={(e) => setForm({ ...form, prompt: e.target.value })}
              placeholder="LLM Extraction Prompt (e.g. Extract price & stock)"
              className="border rounded px-3 py-2 text-sm md:col-span-2"
            />
          ) : form.extractionMode !== "FULL_TEXT" ? (
            <input
              value={form.selectorOrPath}
              onChange={(e) =>
                setForm({ ...form, selectorOrPath: e.target.value })
              }
              placeholder={
                form.extractionMode === "JSONPATH"
                  ? "JSONPath (e.g. $.data.price)"
                  : "CSS Selector (e.g. .price-tag)"
              }
              className="border rounded px-3 py-2 text-sm font-mono md:col-span-2"
            />
          ) : null}

          <input
            type="url"
            value={form.webhookUrl}
            onChange={(e) => setForm({ ...form, webhookUrl: e.target.value })}
            placeholder="Optional Webhook URL (https://...)"
            className="border rounded px-3 py-2 text-sm md:col-span-2"
          />
          <button
            type="submit"
            disabled={!apiKey}
            className="bg-indigo-600 text-white font-semibold px-4 py-2 rounded text-sm hover:bg-indigo-700 disabled:opacity-50"
          >
            Start Monitor
          </button>
        </div>
      </form>

      {/* Monitors List + Live SSE Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white shadow rounded-lg p-6">
          <h2 className="text-lg font-bold text-gray-800 mb-4">
            Active Monitors ({monitors.length})
          </h2>
          {loading ? (
            <p className="text-sm text-gray-500">Loading monitors...</p>
          ) : monitors.length === 0 ? (
            <p className="text-sm text-gray-500">
              No monitors yet. Create one above to start tracking any URL.
            </p>
          ) : (
            <div className="space-y-3">
              {monitors.map((m) => (
                <div
                  key={m.id}
                  className="border rounded-lg p-4 hover:border-indigo-300 transition"
                >
                  <div className="flex flex-wrap justify-between items-start gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-gray-800">{m.name}</span>
                        <span
                          className={`text-xs px-2 py-0.5 rounded-full font-bold ${
                            m.status === "ACTIVE"
                              ? "bg-emerald-100 text-emerald-800"
                              : m.status === "ERROR"
                                ? "bg-red-100 text-red-800"
                                : "bg-yellow-100 text-yellow-800"
                          }`}
                        >
                          {m.status}
                        </span>
                        <span className="text-xs bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded font-mono">
                          {m.mode} · {m.extractionMode}
                        </span>
                      </div>
                      <p className="text-xs text-gray-500 font-mono mt-1 break-all">
                        {m.url}
                      </p>
                    </div>
                    <div className="flex gap-2 text-xs">
                      <button
                        onClick={() => handleAction(m.id, "trigger")}
                        className="px-2.5 py-1 bg-indigo-50 text-indigo-700 rounded hover:bg-indigo-100 font-semibold"
                      >
                        Run Now
                      </button>
                      {m.status === "ACTIVE" ? (
                        <button
                          onClick={() => handleAction(m.id, "pause")}
                          className="px-2.5 py-1 bg-yellow-50 text-yellow-700 rounded hover:bg-yellow-100 font-semibold"
                        >
                          Pause
                        </button>
                      ) : (
                        <button
                          onClick={() => handleAction(m.id, "resume")}
                          className="px-2.5 py-1 bg-emerald-50 text-emerald-700 rounded hover:bg-emerald-100 font-semibold"
                        >
                          Resume
                        </button>
                      )}
                      <button
                        onClick={() => {
                          setSelectedMonitor(m);
                          fetchRuns(m.id);
                        }}
                        className="px-2.5 py-1 bg-gray-100 text-gray-700 rounded hover:bg-gray-200 font-semibold"
                      >
                        Runs
                      </button>
                      <button
                        onClick={() => handleAction(m.id, "delete")}
                        className="px-2.5 py-1 bg-red-50 text-red-700 rounded hover:bg-red-100 font-semibold"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                  {m.snapshots?.[0] && (
                    <pre className="mt-3 bg-gray-50 p-2 rounded text-xs font-mono overflow-x-auto max-h-28">
                      {JSON.stringify(m.snapshots[0].data, null, 2)}
                    </pre>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Real-Time SSE Feed */}
        <div className="bg-white shadow rounded-lg p-6">
          <h2 className="text-lg font-bold text-gray-800 mb-4">
            Real-Time Change Feed
          </h2>
          {liveEvents.length === 0 ? (
            <p className="text-sm text-gray-500">
              Waiting for live change events...
            </p>
          ) : (
            <div className="space-y-3 max-h-[500px] overflow-y-auto">
              {liveEvents.map((ev, idx) => (
                <div
                  key={ev.id || idx}
                  className="border-l-4 border-indigo-500 bg-gray-50 p-3 rounded text-xs"
                >
                  <div className="flex justify-between font-bold text-gray-700">
                    <span>{ev.type}</span>
                    <span className="text-gray-400">#{ev.sequence}</span>
                  </div>
                  <p className="text-gray-600 font-semibold mt-0.5">
                    {ev.monitorName}
                  </p>
                  {ev.payload?.diff && (
                    <pre className="mt-1.5 bg-white p-2 rounded border overflow-x-auto">
                      {JSON.stringify(ev.payload.diff, null, 2)}
                    </pre>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Run History Modal/Drawer */}
      {selectedMonitor && (
        <div className="bg-white shadow rounded-lg p-6">
          <div className="flex justify-between items-center mb-3">
            <h3 className="text-md font-bold">
              Run History — {selectedMonitor.name}
            </h3>
            <button
              onClick={() => setSelectedMonitor(null)}
              className="text-xs text-gray-500 hover:text-gray-800"
            >
              Close
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b text-gray-500 uppercase">
                  <th className="py-2">Status</th>
                  <th className="py-2">HTTP</th>
                  <th className="py-2">Duration</th>
                  <th className="py-2">Started</th>
                  <th className="py-2">Diff / Error</th>
                </tr>
              </thead>
              <tbody>
                {runs.map((r) => (
                  <tr key={r.id} className="border-b">
                    <td className="py-2 font-semibold">{r.status}</td>
                    <td className="py-2">{r.httpStatus || "-"}</td>
                    <td className="py-2">{r.durationMs ? `${r.durationMs}ms` : "-"}</td>
                    <td className="py-2">
                      {new Date(r.startedAt).toLocaleString()}
                    </td>
                    <td className="py-2 font-mono max-w-md truncate">
                      {r.errorMessage || (r.diff ? JSON.stringify(r.diff) : "-")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
