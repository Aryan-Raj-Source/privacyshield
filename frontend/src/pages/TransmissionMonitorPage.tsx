import { useState } from "react";
import { Activity, ShieldAlert, Trash2 } from "lucide-react";
import { NetworkEvent } from "../types/privacy";
import { ExecutionModeBadge } from "../components/common/StatusBadge";
import { JsonViewer } from "../components/common/JsonViewer";
import { networkMonitor } from "../services/networkMonitor";

export function TransmissionMonitorPage({ events }: { events: NetworkEvent[] }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = events.find((e) => e.id === selectedId) ?? events[0] ?? null;

  const remoteCount = events.filter((e) => e.method !== "LOCAL_NO_NET").length;
  const localOnlyCount = events.filter((e) => e.status === "LOCAL_ONLY").length;
  const blockedOrFailed = events.filter(
    (e) => e.status === "BLOCKED" || e.status === "FAILED"
  ).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-100">Live Data Transmission Monitor</h1>
          <p className="text-sm text-slate-400 mt-1">
            Real request instrumentation layer capturing every outgoing payload, size, and local-only event.
          </p>
        </div>
        <button
          onClick={() => networkMonitor.clear()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs border border-slate-700 text-slate-300 hover:bg-slate-800"
        >
          <Trash2 className="w-3.5 h-3.5" />
          Clear Feed
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="glass-panel rounded-xl p-4">
          <div className="text-xs text-slate-400">Actual Network Requests</div>
          <div className="text-xl font-bold text-cyan-300 mt-1">{remoteCount}</div>
        </div>
        <div className="glass-panel rounded-xl p-4">
          <div className="text-xs text-slate-400">Local-Only (0 Bytes Sent)</div>
          <div className="text-xl font-bold text-emerald-400 mt-1">{localOnlyCount}</div>
        </div>
        <div className="glass-panel rounded-xl p-4">
          <div className="text-xs text-slate-400">Blocked / Failed Requests</div>
          <div className="text-xl font-bold text-rose-400 mt-1">{blockedOrFailed}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 glass-panel rounded-xl p-4">
          <h2 className="text-sm font-semibold text-slate-200 mb-3 flex items-center gap-2">
            <Activity className="w-4 h-4 text-cyan-400" />
            Instrumented Event Feed
          </h2>
          {events.length === 0 ? (
            <div className="text-sm text-slate-500 py-10 text-center">
              No transmission events recorded yet. Run a computation in the Privacy Playground.
            </div>
          ) : (
            <div className="space-y-2 max-h-[460px] overflow-y-auto pr-1">
              {events.map((ev) => (
                <button
                  key={ev.id}
                  onClick={() => setSelectedId(ev.id)}
                  className={`w-full text-left p-3 rounded-lg border transition-colors ${
                    selected?.id === ev.id
                      ? "bg-cyan-950/30 border-cyan-500/40"
                      : "bg-navy-950/70 border-slate-800 hover:border-slate-700"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-xs font-mono font-semibold text-slate-200">
                        {ev.method} {ev.endpoint}
                      </span>
                      <ExecutionModeBadge mode={ev.executionType} />
                    </div>
                    <span
                      className={`text-[11px] font-mono px-2 py-0.5 rounded ${
                        ev.status === "SUCCESS" || ev.status === "LOCAL_ONLY"
                          ? "bg-emerald-500/15 text-emerald-300"
                          : ev.status === "QUEUED_OFFLINE"
                          ? "bg-amber-500/15 text-amber-300"
                          : "bg-rose-500/15 text-rose-300"
                      }`}
                    >
                      {ev.status}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-400 mt-1.5 font-mono">
                    <span>Dest: {ev.destination}</span>
                    <span>
                      {ev.payloadBytes} B • {ev.latencyMs} ms
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="glass-panel rounded-xl p-4 space-y-4">
          <h2 className="text-sm font-semibold text-slate-200">Request Inspector</h2>
          {!selected ? (
            <p className="text-xs text-slate-500">Select an event to inspect its redacted payload.</p>
          ) : (
            <>
              <div className="space-y-2 text-xs">
                <div>
                  <span className="text-slate-400">Transmitted Categories:</span>
                  <div className="font-mono text-cyan-300 mt-0.5">
                    {selected.categoriesTransmitted.length > 0
                      ? selected.categoriesTransmitted.join(", ")
                      : "None"}
                  </div>
                </div>
                <div>
                  <span className="text-slate-400">Excluded Raw Fields:</span>
                  <div className="font-mono text-emerald-400 mt-0.5">
                    {selected.categoriesExcluded.length > 0
                      ? selected.categoriesExcluded.join(", ")
                      : "None"}
                  </div>
                </div>
                {selected.errorMessage && (
                  <div className="p-2 rounded bg-rose-950/40 border border-rose-700/50 text-rose-300 flex items-start gap-1.5">
                    <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{selected.errorMessage}</span>
                  </div>
                )}
              </div>
              <JsonViewer
                title="Redacted Payload Preview"
                data={selected.redactedPayloadPreview}
                maxHeight="max-h-72"
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
