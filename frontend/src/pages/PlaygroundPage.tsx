import { useState } from "react";
import { AlertTriangle, CheckCircle2, Clock, Play, ShieldAlert, Sparkles } from "lucide-react";
import { SAMPLE_PROFILES } from "../data/sampleDatasets";
import { TASK_SPECIFICATIONS } from "../data/taskSpecs";
import { JsonViewer } from "../components/common/JsonViewer";
import { ExecutionModeBadge, SensitivityBadge } from "../components/common/StatusBadge";
import { PipelineExecutionOutcome } from "../types/privacy";

export function PlaygroundPage({
  selectedProfileId,
  onSelectProfile,
  rawJsonInput,
  onChangeRawJson,
  selectedTaskId,
  onSelectTask,
  onRun,
  isRunning,
  outcome,
}: {
  selectedProfileId: string;
  onSelectProfile: (id: string) => void;
  rawJsonInput: string;
  onChangeRawJson: (val: string) => void;
  selectedTaskId: string;
  onSelectTask: (id: string) => void;
  onRun: (overrideTaskId?: string) => Promise<PipelineExecutionOutcome | undefined>;
  isRunning: boolean;
  outcome: PipelineExecutionOutcome | null;
}) {
  const [jsonError, setJsonError] = useState<string | null>(null);

  const handleRun = async (overrideTaskId?: string) => {
    try {
      JSON.parse(rawJsonInput);
      setJsonError(null);
    } catch {
      setJsonError("Invalid JSON format. Please fix the input before running.");
      return;
    }
    await onRun(overrideTaskId);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-100">Privacy Computation Playground</h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Inspect raw input, sensitivity classification, automatic execution routing, data minimization, and local result reconstruction.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => {
              onSelectTask("local_financial_health");
              handleRun("local_financial_health");
            }}
            className="px-3 py-1.5 rounded-lg text-xs font-medium bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/25"
          >
            Scenario 1: Local Only
          </button>
          <button
            onClick={() => {
              onSelectTask("hybrid_financial_advisory");
              handleRun("hybrid_financial_advisory");
            }}
            className="px-3 py-1.5 rounded-lg text-xs font-medium bg-cyan-500/15 border border-cyan-500/40 text-cyan-300 hover:bg-cyan-500/25"
          >
            Scenario 2: Hybrid
          </button>
          <button
            onClick={() => {
              onSelectTask("remote_cohort_benchmark");
              handleRun("remote_cohort_benchmark");
            }}
            className="px-3 py-1.5 rounded-lg text-xs font-medium bg-violet-500/15 border border-violet-500/40 text-violet-300 hover:bg-violet-500/25"
          >
            Scenario 3: Remote
          </button>
        </div>
      </div>

      {/* 3-Column Split Screen */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        {/* LEFT: Original Input & Dataset */}
        <div className="glass-panel rounded-xl p-4 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-200">1. Raw Input (Browser Only)</h2>
            <span className="text-[11px] font-mono text-emerald-400">In-Memory Only</span>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">Sample Fictional Profile</label>
            <select
              value={selectedProfileId}
              onChange={(e) => onSelectProfile(e.target.value)}
              className="w-full rounded-lg bg-navy-950 border border-slate-700 px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
            >
              {SAMPLE_PROFILES.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">Computation Task</label>
            <select
              value={selectedTaskId}
              onChange={(e) => onSelectTask(e.target.value)}
              className="w-full rounded-lg bg-navy-950 border border-slate-700 px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
            >
              {TASK_SPECIFICATIONS.map((t) => (
                <option key={t.id} value={t.id}>
                  [{t.scenarioLabel}] {t.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex-1 flex flex-col">
            <label className="block text-xs text-slate-400 mb-1">Raw Personal JSON</label>
            <textarea
              value={rawJsonInput}
              onChange={(e) => onChangeRawJson(e.target.value)}
              rows={13}
              spellCheck={false}
              className="w-full flex-1 rounded-lg bg-navy-950 border border-slate-700 p-3 text-xs font-mono text-slate-200 focus:outline-none focus:border-cyan-500"
            />
            {jsonError && <p className="text-xs text-rose-400 mt-1">{jsonError}</p>}
          </div>

          <button
            onClick={() => handleRun()}
            disabled={isRunning}
            className="w-full py-2.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-60 text-navy-950 font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
          >
            <Play className="w-4 h-4" />
            {isRunning ? "Executing Pipeline..." : "Run Automatic Execution"}
          </button>
        </div>

        {/* CENTER: Classification, Transformation & Decision */}
        <div className="glass-panel rounded-xl p-4 flex flex-col gap-4">
          <h2 className="text-sm font-semibold text-slate-200">
            2. Classification & Decision Engine
          </h2>

          {!outcome ? (
            <div className="flex-1 flex items-center justify-center text-sm text-slate-500 text-center p-6">
              Click "Run Automatic Execution" or choose a Scenario button above to inspect live classification and routing.
            </div>
          ) : (
            <>
              <div className="p-3 rounded-lg bg-navy-950/80 border border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-400">Selected Execution Mode</span>
                  <ExecutionModeBadge mode={outcome.decision.selectedMode} />
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">{outcome.decision.reason}</p>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-slate-300">
                    Sensitivity Scan ({outcome.classification.totalFields} fields)
                  </span>
                  <SensitivityBadge level={outcome.classification.highestSensitivity} />
                </div>
                <div className="max-h-52 overflow-y-auto space-y-1.5 pr-1">
                  {outcome.classification.fields.map((f) => (
                    <div
                      key={f.field}
                      className="flex items-center justify-between px-2.5 py-1.5 rounded bg-navy-950/70 border border-slate-800/80 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-mono text-slate-200">{f.field}</span>
                        <span className="text-[10px] text-slate-500 ml-2">
                          ({f.method === "RULE_BASED" ? "Rule" : "ML Heuristic"})
                        </span>
                      </div>
                      <SensitivityBadge level={f.sensitivity} />
                    </div>
                  ))}
                </div>
              </div>

              {outcome.minimizationReport && (
                <div className="p-3 rounded-lg bg-navy-950/80 border border-slate-800 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400 font-semibold">Data Minimization</span>
                    <span className="text-emerald-400 font-mono">
                      {outcome.minimizationReport.originalPayloadBytes}B →{" "}
                      {outcome.minimizationReport.minimizedPayloadBytes}B (-
                      {outcome.minimizationReport.reductionPercentage}%)
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Excluded {outcome.minimizationReport.excludedFields.length} raw fields;
                    transmitting {outcome.minimizationReport.selectedFields.length} categorical features.
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* RIGHT: Minimized Payload & Reconstructed Results */}
        <div className="glass-panel rounded-xl p-4 flex flex-col gap-4">
          <h2 className="text-sm font-semibold text-slate-200">
            3. Outgoing Payload & Reconstructed Result
          </h2>

          {!outcome ? (
            <div className="flex-1 flex items-center justify-center text-sm text-slate-500 text-center p-6">
              Minimized outgoing JSON, server response, and browser-reconstructed results will appear here.
            </div>
          ) : (
            <>
              <JsonViewer
                title={
                  outcome.minimizationReport
                    ? "Actual Outgoing Minimized JSON (Zero Raw PII)"
                    : "Outgoing Payload (None — 100% Local Execution)"
                }
                data={
                  outcome.minimizationReport
                    ? outcome.minimizationReport.minimizedPayload
                    : { status: "NO_NETWORK_TRANSMISSION", bytes_sent: 0 }
                }
                maxHeight="max-h-44"
              />

              {outcome.remoteResponse && (
                <JsonViewer
                  title="Server Response (Cohort Code & Guidance)"
                  data={outcome.remoteResponse}
                  maxHeight="max-h-36"
                />
              )}

              <div className="p-3.5 rounded-lg bg-cyan-950/25 border border-cyan-500/30 space-y-2.5">
                <div className="flex items-center gap-2 text-cyan-300 font-semibold text-sm">
                  <Sparkles className="w-4 h-4" />
                  <span>{outcome.reconstructed.headline}</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {outcome.reconstructed.personalizedSummary}
                </p>

                <div className="grid grid-cols-3 gap-2 pt-1">
                  {outcome.reconstructed.metrics.map((m) => (
                    <div
                      key={m.label}
                      className="p-2 rounded bg-navy-950/80 border border-slate-800 text-center"
                    >
                      <div className="text-[10px] text-slate-400">{m.label}</div>
                      <div className="text-xs font-bold text-slate-100 mt-0.5">{m.value}</div>
                      <div className="text-[9px] font-mono text-cyan-400 mt-0.5">{m.source}</div>
                    </div>
                  ))}
                </div>

                <ul className="space-y-1 pt-1">
                  {outcome.reconstructed.actionItems.map((item, idx) => (
                    <li key={idx} className="text-xs text-slate-300 flex items-start gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>

                <div className="text-[11px] text-emerald-300/90 pt-1 border-t border-slate-800/80">
                  {outcome.reconstructed.privacyGuaranteeNote}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Execution Timeline */}
      {outcome && (
        <div className="glass-panel rounded-xl p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
              <Clock className="w-4 h-4 text-cyan-400" />
              Execution Timeline
            </h3>
            {outcome.minimizationReport && (
              <span className="text-[11px] text-amber-300 flex items-center gap-1">
                <ShieldAlert className="w-3.5 h-3.5" />
                Residual Risk: Categorical bands are minimized, not 100% anonymous.
              </span>
            )}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
            {outcome.timeline.map((step, i) => (
              <div
                key={i}
                className="p-3 rounded-lg bg-navy-950/80 border border-slate-800 flex flex-col justify-between"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-200">{step.step}</span>
                  <span
                    className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                      step.status === "DONE"
                        ? "bg-emerald-500/15 text-emerald-300"
                        : step.status === "SKIPPED"
                        ? "bg-slate-800 text-slate-400"
                        : "bg-rose-500/15 text-rose-300"
                    }`}
                  >
                    {step.status}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mt-1.5">{step.detail}</p>
                <div className="text-[10px] font-mono text-slate-500 mt-2">{step.durationMs} ms</div>
              </div>
            ))}
          </div>
          {outcome.minimizationReport && (
            <div className="mt-3 p-3 rounded-lg bg-amber-950/20 border border-amber-700/40 text-xs text-amber-200/90 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold">Honest Residual Privacy Disclosure: </span>
                {outcome.minimizationReport.residualRisks[0]}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
