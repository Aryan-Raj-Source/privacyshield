import { useMemo } from "react";
import { classifyDataset } from "../engines/classificationEngine";
import { ClassificationRule } from "../types/privacy";
import { SensitivityBadge } from "../components/common/StatusBadge";

export function ClassificationPage({
  rawJsonInput,
  rules,
  onUpdateRules,
}: {
  rawJsonInput: string;
  rules: ClassificationRule[];
  onUpdateRules: (next: ClassificationRule[]) => void;
}) {
  const summary = useMemo(() => {
    try {
      const parsed = JSON.parse(rawJsonInput) as Record<string, unknown>;
      return classifyDataset(parsed, rules);
    } catch {
      return null;
    }
  }, [rawJsonInput, rules]);

  const toggleRule = (id: string) => {
    onUpdateRules(rules.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r)));
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-100">Sensitivity Classification Engine</h1>
        <p className="text-sm text-slate-400 mt-1">
          Deterministic rule-based detection paired with heuristic entropy fallback for unknown attributes.
        </p>
      </div>

      <div className="glass-panel rounded-xl p-5">
        <h2 className="text-sm font-semibold text-slate-200 mb-3">
          Active Field Classifications ({summary?.totalFields ?? 0} fields)
        </h2>
        {!summary ? (
          <p className="text-sm text-rose-400">Invalid JSON in Playground input.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-2 pr-4">Field</th>
                  <th className="py-2 pr-4">Category</th>
                  <th className="py-2 pr-4">Sensitivity</th>
                  <th className="py-2 pr-4">Method</th>
                  <th className="py-2 pr-4">Confidence</th>
                  <th className="py-2">Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {summary.fields.map((f) => (
                  <tr key={f.field}>
                    <td className="py-2.5 pr-4 font-mono text-slate-200">{f.field}</td>
                    <td className="py-2.5 pr-4 font-mono text-slate-400">{f.category}</td>
                    <td className="py-2.5 pr-4">
                      <SensitivityBadge level={f.sensitivity} />
                    </td>
                    <td className="py-2.5 pr-4">
                      <span
                        className={`px-2 py-0.5 rounded font-mono text-[10px] ${
                          f.method === "RULE_BASED"
                            ? "bg-cyan-500/15 text-cyan-300"
                            : "bg-violet-500/15 text-violet-300"
                        }`}
                      >
                        {f.method}
                      </span>
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-slate-300">
                      {Math.round(f.confidence * 100)}%
                    </td>
                    <td className="py-2.5 text-slate-400">{f.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="glass-panel rounded-xl p-5">
        <h2 className="text-sm font-semibold text-slate-200 mb-3">Configurable Classification Rules</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {rules.map((r) => (
            <label
              key={r.id}
              className="p-3 rounded-lg bg-navy-950/70 border border-slate-800 flex items-start justify-between gap-3 cursor-pointer"
            >
              <div>
                <div className="text-xs font-semibold text-slate-200">{r.name}</div>
                <div className="text-[11px] text-slate-400 mt-0.5">{r.reason}</div>
                <div className="mt-1.5 flex items-center gap-2">
                  <SensitivityBadge level={r.level} />
                  <span className="text-[10px] font-mono text-slate-500">
                    keys: {r.keyPatterns.slice(0, 4).join(", ")}
                  </span>
                </div>
              </div>
              <input
                type="checkbox"
                checked={r.enabled}
                onChange={() => toggleRule(r.id)}
                className="mt-1 accent-cyan-400"
              />
            </label>
          ))}
        </div>
      </div>
    </div>
  );
}
