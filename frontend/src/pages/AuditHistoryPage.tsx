import { RefreshCw, Trash2 } from "lucide-react";
import { AuditLogEntry, OfflineQueuedTask } from "../types/privacy";
import { ExecutionModeBadge, SensitivityBadge } from "../components/common/StatusBadge";

export function AuditHistoryPage({
  auditLogs,
  offlineQueue,
  effectiveOnline,
  onSyncQueue,
  onClearHistory,
}: {
  auditLogs: AuditLogEntry[];
  offlineQueue: OfflineQueuedTask[];
  effectiveOnline: boolean;
  onSyncQueue: () => void;
  onClearHistory: () => void;
}) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-100">Audit History & Offline Queue</h1>
          <p className="text-sm text-slate-400 mt-1">
            Stored locally in browser IndexedDB. Raw personal profiles are never written to audit logs.
          </p>
        </div>
        <button
          onClick={onClearHistory}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs border border-slate-700 text-slate-300 hover:bg-slate-800"
        >
          <Trash2 className="w-3.5 h-3.5" />
          Clear Audit Logs
        </button>
      </div>

      <div className="glass-panel rounded-xl p-5">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-slate-200">
            Offline Task Queue ({offlineQueue.length})
          </h2>
          <button
            onClick={onSyncQueue}
            disabled={!effectiveOnline}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs bg-cyan-500/15 border border-cyan-500/40 text-cyan-300 disabled:opacity-40"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Retry Eligible Minimized Tasks
          </button>
        </div>
        {offlineQueue.length === 0 ? (
          <p className="text-xs text-slate-500">No offline tasks queued.</p>
        ) : (
          <div className="space-y-2">
            {offlineQueue.map((q) => (
              <div
                key={q.id}
                className="p-3 rounded-lg bg-navy-950/70 border border-slate-800 flex items-center justify-between text-xs"
              >
                <div>
                  <span className="font-mono text-slate-200">{q.taskId}</span>
                  <span className="text-slate-500 ml-2">
                    ({q.minimizationReport.minimizedPayloadBytes}B minimized payload only)
                  </span>
                </div>
                <span className="font-mono text-amber-300">{q.status}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="glass-panel rounded-xl p-5">
        <h2 className="text-sm font-semibold text-slate-200 mb-3">Execution Audit Trail</h2>
        {auditLogs.length === 0 ? (
          <p className="text-xs text-slate-500">No audit entries recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-2 pr-4">Timestamp</th>
                  <th className="py-2 pr-4">Task</th>
                  <th className="py-2 pr-4">Mode</th>
                  <th className="py-2 pr-4">Max Sensitivity</th>
                  <th className="py-2 pr-4">Reduction</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-2.5 pr-4 font-mono text-slate-400">
                      {new Date(log.timestamp).toLocaleTimeString()}
                    </td>
                    <td className="py-2.5 pr-4 text-slate-200">{log.taskName}</td>
                    <td className="py-2.5 pr-4">
                      <ExecutionModeBadge mode={log.executionMode} />
                    </td>
                    <td className="py-2.5 pr-4">
                      <SensitivityBadge level={log.highestSensitivity} />
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-emerald-400">
                      -{log.reductionPercentage}%
                    </td>
                    <td className="py-2.5 font-mono text-slate-300">{log.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
