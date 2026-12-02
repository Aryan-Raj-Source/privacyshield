import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AuditLogEntry, NetworkEvent } from "../types/privacy";

const PIE_COLORS = ["#10b981", "#06b6d4", "#8b5cf6", "#f59e0b"];

export function AnalyticsPage({
  auditLogs,
  networkEvents,
}: {
  auditLogs: AuditLogEntry[];
  networkEvents: NetworkEvent[];
}) {
  const modeCounts = [
    { name: "LOCAL", value: auditLogs.filter((l) => l.executionMode === "LOCAL").length },
    { name: "HYBRID", value: auditLogs.filter((l) => l.executionMode === "HYBRID").length },
    { name: "REMOTE", value: auditLogs.filter((l) => l.executionMode === "REMOTE").length },
    {
      name: "OFFLINE",
      value: auditLogs.filter((l) => l.executionMode === "OFFLINE_FALLBACK").length,
    },
  ].filter((d) => d.value > 0);

  const reductionSeries = auditLogs
    .slice(0, 8)
    .reverse()
    .map((l, idx) => ({
      run: `#${idx + 1}`,
      reduction: l.reductionPercentage,
      excluded: l.originalFieldsCount - l.transmittedFieldsCount,
    }));

  const totalExcludedFields = auditLogs.reduce(
    (sum, l) => sum + Math.max(0, l.originalFieldsCount - l.transmittedFieldsCount),
    0
  );
  const totalBytesSent = networkEvents
    .filter((e) => e.method !== "LOCAL_NO_NET")
    .reduce((sum, e) => sum + e.payloadBytes, 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-100">Privacy & Execution Analytics</h1>
        <p className="text-sm text-slate-400 mt-1">
          Metrics computed directly from real local executions, minimization reports, and instrumented requests.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="glass-panel rounded-xl p-4">
          <div className="text-xs text-slate-400">Sensitive/Raw Fields Excluded</div>
          <div className="text-2xl font-bold text-emerald-400 mt-1">{totalExcludedFields}</div>
        </div>
        <div className="glass-panel rounded-xl p-4">
          <div className="text-xs text-slate-400">Total Minimized Egress</div>
          <div className="text-2xl font-bold text-cyan-300 mt-1">{totalBytesSent} B</div>
        </div>
        <div className="glass-panel rounded-xl p-4">
          <div className="text-xs text-slate-400">Completed Executions</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">{auditLogs.length}</div>
        </div>
      </div>

      {auditLogs.length === 0 ? (
        <div className="glass-panel rounded-xl p-10 text-center text-sm text-slate-500">
          Run scenarios in the Privacy Playground to populate live charts.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="glass-panel rounded-xl p-5">
            <h2 className="text-sm font-semibold text-slate-200 mb-4">
              Execution Mode Distribution
            </h2>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={modeCounts}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={85}
                    label
                  >
                    {modeCounts.map((_, idx) => (
                      <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="glass-panel rounded-xl p-5">
            <h2 className="text-sm font-semibold text-slate-200 mb-4">
              Payload Reduction (%) Per Run
            </h2>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={reductionSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="run" stroke="#94a3b8" fontSize={12} />
                  <YAxis stroke="#94a3b8" fontSize={12} domain={[0, 100]} />
                  <Tooltip />
                  <Bar dataKey="reduction" fill="#06b6d4" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
