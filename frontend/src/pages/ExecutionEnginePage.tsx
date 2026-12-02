import { CheckCircle2, XCircle } from "lucide-react";
import { TASK_SPECIFICATIONS } from "../data/taskSpecs";
import { PipelineExecutionOutcome } from "../types/privacy";
import { ExecutionModeBadge } from "../components/common/StatusBadge";

export function ExecutionEnginePage({
  outcome,
  selectedTaskId,
}: {
  outcome: PipelineExecutionOutcome | null;
  selectedTaskId: string;
}) {
  const activeTask =
    outcome?.task ?? TASK_SPECIFICATIONS.find((t) => t.id === selectedTaskId) ?? TASK_SPECIFICATIONS[0];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-100">Automatic Execution Decision Engine</h1>
        <p className="text-sm text-slate-400 mt-1">
          Deterministic policy evaluation balancing sensitivity, local capability, connectivity, and consent.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-panel rounded-xl p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-200">Task Specification: {activeTask.name}</h2>
          <p className="text-xs text-slate-400">{activeTask.description}</p>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between py-1.5 border-b border-slate-800">
              <span className="text-slate-400">Task ID</span>
              <span className="font-mono text-slate-200">{activeTask.id}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-slate-800">
              <span className="text-slate-400">Local Execution Supported</span>
              <span className="font-mono text-slate-200">
                {activeTask.localExecutionSupported ? "YES" : "NO"}
              </span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-slate-800">
              <span className="text-slate-400">Remote Model Required</span>
              <span className="font-mono text-slate-200">
                {activeTask.remoteExecutionRequired ? "YES" : "NO"}
              </span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-slate-800">
              <span className="text-slate-400">Offline Compatible</span>
              <span className="font-mono text-slate-200">
                {activeTask.offlineCompatible ? "YES" : "NO"}
              </span>
            </div>
            <div className="flex justify-between py-1.5">
              <span className="text-slate-400">Minimum Info Needed</span>
              <span className="font-mono text-cyan-300 text-right">
                {activeTask.minimumInfoNeeded.join(", ")}
              </span>
            </div>
          </div>
        </div>

        <div className="glass-panel rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-200">Latest Policy Decision</h2>
            {outcome && <ExecutionModeBadge mode={outcome.decision.selectedMode} />}
          </div>

          {!outcome ? (
            <p className="text-sm text-slate-500">
              Run a task in the Privacy Playground to inspect the live decision trace.
            </p>
          ) : (
            <>
              <p className="text-xs text-slate-300 bg-navy-950/70 p-3 rounded-lg border border-slate-800">
                {outcome.decision.reason}
              </p>

              <div className="space-y-2">
                {outcome.decision.ruleTrace.map((t, i) => (
                  <div key={i} className="flex items-start gap-2 text-xs">
                    {t.passed ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <span className="font-semibold text-slate-200">{t.rule}: </span>
                      <span className="text-slate-400">{t.detail}</span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-2 border-t border-slate-800">
                <div className="text-xs font-semibold text-slate-300 mb-2">
                  Alternative Execution Options
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {outcome.decision.alternativeModes.map((alt) => (
                    <div
                      key={alt.mode}
                      className="p-2 rounded bg-navy-950/70 border border-slate-800 text-[11px]"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-semibold text-slate-200">{alt.mode}</span>
                        <span className={alt.available ? "text-emerald-400" : "text-slate-500"}>
                          {alt.available ? "Available" : "Unavailable"}
                        </span>
                      </div>
                      <div className="text-slate-400 mt-1">{alt.note}</div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
