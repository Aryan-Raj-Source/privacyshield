import { Activity, Cpu, Database, HardDrive, ShieldCheck, WifiOff } from "lucide-react";
import { AuditLogEntry, NetworkEvent, OfflineQueuedTask } from "../types/privacy";
import { ExecutionModeBadge } from "../components/common/StatusBadge";

export function DashboardPage({
  auditLogs,
  networkEvents,
  offlineQueue,
  effectiveOnline,
  onNavigatePlayground,
}: {
  auditLogs: AuditLogEntry[];
  networkEvents: NetworkEvent[];
  offlineQueue: OfflineQueuedTask[];
  effectiveOnline: boolean;
  onNavigatePlayground: () => void;
}) {
  const total = auditLogs.length;
  const localCount = auditLogs.filter((l) => l.executionMode === "LOCAL").length;
  const hybridCount = auditLogs.filter((l) => l.executionMode === "HYBRID").length;
  const remoteCount = auditLogs.filter((l) => l.executionMode === "REMOTE").length;
  const avgReduction =
    total > 0
      ? Math.round(auditLogs.reduce((acc, l) => acc + l.reductionPercentage, 0) / total)
      : 100;
  const pendingOffline = offlineQueue.filter((q) => q.status === "PENDING").length;

  const cards = [
    { label: "Total Computations", value: total, icon: Activity, color: "text-cyan-400" },
    { label: "Local Executions", value: localCount, icon: HardDrive, color: "text-emerald-400" },
    { label: "Hybrid Executions", value: hybridCount, icon: Cpu, color: "text-sky-400" },
    { label: "Remote (Minimized)", value: remoteCount, icon: Database, color: "text-violet-400" },
    { label: "Avg Data Reduction", value: `${avgReduction}%`, icon: ShieldCheck, color: "text-emerald-300" },
    { label: "Offline Queued", value: pendingOffline, icon: WifiOff, color: "text-amber-400" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-100">PrivacyShield Overview</h1>
          <p className="text-sm text-slate-400 mt-1">
            Real-time zero-trust computation telemetry derived from browser execution events.
          </p>
        </div>
        <button
          onClick={onNavigatePlayground}
          className="px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-navy-950 font-semibold text-sm transition-colors"
        >
          Open Privacy Playground
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div key={c.label} className="glass-panel rounded-xl p-5 flex items-center justify-between">
              <div>
                <div className="text-xs uppercase tracking-wider text-slate-400">{c.label}</div>
                <div className="text-2xl font-bold text-slate-100 mt-1">{c.value}</div>
              </div>
              <div className="w-10 h-10 rounded-lg bg-slate-800/80 flex items-center justify-center">
                <Icon className={`w-5 h-5 ${c.color}`} />
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-panel rounded-xl p-5">
          <h2 className="text-sm font-semibold text-slate-200 mb-3">Recent Execution Events</h2>
          {auditLogs.length === 0 ? (
            <div className="text-sm text-slate-500 py-8 text-center">
              No executions yet. Run a scenario in the Privacy Playground to generate live telemetry.
            </div>
          ) : (
            <div className="space-y-2.5">
              {auditLogs.slice(0, 6).map((log) => (
                <div
                  key={log.id}
                  className="p-3 rounded-lg bg-navy-950/70 border border-slate-800/80 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-200 truncate">{log.taskName}</div>
                    <div className="text-xs text-slate-400 truncate mt-0.5">{log.summary}</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs font-mono text-emerald-400">
                      -{log.reductionPercentage}%
                    </span>
                    <ExecutionModeBadge mode={log.executionMode} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="glass-panel rounded-xl p-5">
          <h2 className="text-sm font-semibold text-slate-200 mb-3">Protection Status</h2>
          <div className="space-y-3 text-sm">
            <div className="flex justify-between py-2 border-b border-slate-800/70">
              <span className="text-slate-400">Network Connectivity</span>
              <span className={effectiveOnline ? "text-emerald-400 font-mono" : "text-amber-400 font-mono"}>
                {effectiveOnline ? "ONLINE" : "OFFLINE FALLBACK"}
              </span>
            </div>
            <div className="flex justify-between py-2 border-b border-slate-800/70">
              <span className="text-slate-400">Raw PII Transmission Policy</span>
              <span className="text-emerald-400 font-mono">STRICTLY BLOCKED</span>
            </div>
            <div className="flex justify-between py-2 border-b border-slate-800/70">
              <span className="text-slate-400">Instrumented Network Requests</span>
              <span className="text-slate-200 font-mono">{networkEvents.length}</span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-slate-400">Local Persistence</span>
              <span className="text-cyan-300 font-mono">Browser IndexedDB</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
