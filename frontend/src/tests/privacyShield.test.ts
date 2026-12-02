import { describe, expect, it, vi } from "vitest";
import { SAMPLE_PROFILES } from "../data/sampleDatasets";
import { TASK_SPECIFICATIONS } from "../data/taskSpecs";
import { classifyDataset } from "../engines/classificationEngine";
import { evaluateExecutionDecision } from "../engines/decisionEngine";
import { runLocalComputation } from "../engines/localComputationEngine";
import { minimizeForRemote } from "../engines/minimizationEngine";
import { reconstructResult } from "../engines/reconstructionEngine";
import { runPrivacyPipeline } from "../services/orchestrator";
import { DEFAULT_CONSENT_POLICY } from "../services/storageService";
import { networkMonitor } from "../services/networkMonitor";

const sampleProfile = SAMPLE_PROFILES[0].data;
const localTask = TASK_SPECIFICATIONS.find((t) => t.id === "local_financial_health")!;
const hybridTask = TASK_SPECIFICATIONS.find((t) => t.id === "hybrid_financial_advisory")!;
const remoteTask = TASK_SPECIFICATIONS.find((t) => t.id === "remote_cohort_benchmark")!;

describe("PrivacyShield Core Engines & Workflows", () => {
  it("classifies sensitive, personal, and highly sensitive fields accurately", () => {
    const summary = classifyDataset(sampleProfile);
    const byField = Object.fromEntries(summary.fields.map((f) => [f.field, f]));

    expect(summary.highestSensitivity).toBe("HIGHLY_SENSITIVE");
    expect(byField.ssn.sensitivity).toBe("HIGHLY_SENSITIVE");
    expect(byField.ssn.method).toBe("RULE_BASED");
    expect(byField.monthly_income.sensitivity).toBe("SENSITIVE");
    expect(byField.email.sensitivity).toBe("SENSITIVE");
    expect(byField.name.sensitivity).toBe("PERSONAL");
    expect(byField.risk_appetite.sensitivity).toBe("INTERNAL");
  });

  it("computes accurate local financial metrics in the browser", () => {
    const local = runLocalComputation(sampleProfile);
    expect(local.debtToIncomeRatio).toBeCloseTo(14500 / (7200 * 12), 2);
    expect(local.savingsRate).toBeCloseTo((7200 - 4100) / 7200, 2);
    expect(local.monthlySurplus).toBe(3100);
    expect(local.derivedFeatures.income_bracket).toBe("middle");
  });

  it("routes local, hybrid, remote, and offline fallback deterministically", () => {
    const classification = classifyDataset(sampleProfile);

    const localDec = evaluateExecutionDecision({
      task: localTask,
      classification,
      networkOnline: true,
      consent: DEFAULT_CONSENT_POLICY,
    });
    expect(localDec.selectedMode).toBe("LOCAL");

    const hybridDec = evaluateExecutionDecision({
      task: hybridTask,
      classification,
      networkOnline: true,
      consent: DEFAULT_CONSENT_POLICY,
    });
    expect(hybridDec.selectedMode).toBe("HYBRID");

    const remoteDec = evaluateExecutionDecision({
      task: remoteTask,
      classification,
      networkOnline: true,
      consent: DEFAULT_CONSENT_POLICY,
    });
    expect(remoteDec.selectedMode).toBe("REMOTE");

    const offlineDec = evaluateExecutionDecision({
      task: hybridTask,
      classification,
      networkOnline: false,
      consent: DEFAULT_CONSENT_POLICY,
    });
    expect(offlineDec.selectedMode).toBe("OFFLINE_FALLBACK");
  });

  it("enforces consent and strict local-only mode", () => {
    const classification = classifyDataset(sampleProfile);
    const blocked = evaluateExecutionDecision({
      task: hybridTask,
      classification,
      networkOnline: true,
      consent: { ...DEFAULT_CONSENT_POLICY, strictLocalOnlyMode: true },
    });
    expect(blocked.selectedMode).toBe("LOCAL");

    const remoteBlocked = evaluateExecutionDecision({
      task: remoteTask,
      classification,
      networkOnline: true,
      consent: { ...DEFAULT_CONSENT_POLICY, allowRemoteComputation: false },
    });
    expect(remoteBlocked.selectedMode).toBe("OFFLINE_FALLBACK");
  });

  it("excludes original personal profile from outgoing hybrid payload", async () => {
    const local = runLocalComputation(sampleProfile);
    const report = await minimizeForRemote(
      sampleProfile,
      local,
      hybridTask,
      "HYBRID",
      true,
      true
    );

    const serialized = JSON.stringify(report.minimizedPayload);
    expect(serialized).not.toContain("Aarav Mehta");
    expect(serialized).not.toContain("aarav.mehta.demo@example.test");
    expect(serialized).not.toContain("000-12-3456");
    expect(serialized).not.toContain("742 Evergreen Terrace");
    expect(serialized).not.toContain("7200");
    expect(serialized).not.toContain("14500");
    expect(report.reductionPercentage).toBeGreaterThan(0);
    expect(report.minimizedPayloadBytes).toBeLessThan(report.originalPayloadBytes);
    expect(report.minimizedPayload.features.pseudonym_id).toMatch(/^ps_/);
  });

  it("reconstructs personalized results locally from remote recommendation codes", () => {
    const local = runLocalComputation(sampleProfile);
    const reconstructed = reconstructResult(sampleProfile, local, hybridTask, {
      task_id: hybridTask.id,
      pseudonym_id: "ps_demo1234",
      recommendation_code: "REC_GROWTH_OPTIMIZE",
      result_category: "STRONG_POSITION",
      resilience_index: 84,
      cohort_benchmark: {
        income_bracket: "middle",
        cohort_median_savings_rate: 0.18,
        regional_cost_factor: 1.0,
      },
      general_guidance: "Cohort guidance text.",
    });

    expect(reconstructed.personalizedSummary).toContain("Aarav Mehta");
    expect(reconstructed.personalizedSummary).toContain("REC_GROWTH_OPTIMIZE");
    expect(reconstructed.metrics.some((m) => m.source === "RECONSTRUCTED")).toBe(true);
  });

  it("executes local-only workflow with zero network calls", async () => {
    networkMonitor.clear();
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    const outcome = await runPrivacyPipeline({
      rawInput: sampleProfile,
      task: localTask,
      networkOnline: true,
      consent: DEFAULT_CONSENT_POLICY,
    });

    expect(outcome.decision.selectedMode).toBe("LOCAL");
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(networkMonitor.getEvents()[0].status).toBe("LOCAL_ONLY");
    fetchSpy.mockRestore();
  });

  it("executes offline fallback without network calls and queues minimized payload only", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const outcome = await runPrivacyPipeline({
      rawInput: sampleProfile,
      task: hybridTask,
      networkOnline: false,
      consent: DEFAULT_CONSENT_POLICY,
    });

    expect(outcome.decision.selectedMode).toBe("OFFLINE_FALLBACK");
    expect(outcome.queuedOffline).toBe(true);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("completes end-to-end hybrid workflow with mocked backend and local reconstruction", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        task_id: "hybrid_financial_advisory",
        pseudonym_id: "ps_mock12345678",
        recommendation_code: "REC_BUFFER_REBALANCE",
        result_category: "MODERATE_STABILITY",
        resilience_index: 68,
        cohort_benchmark: {
          income_bracket: "middle",
          cohort_median_savings_rate: 0.18,
          regional_cost_factor: 1.0,
        },
        general_guidance: "Build a 4-6 month liquidity buffer.",
      }),
    } as Response);

    const outcome = await runPrivacyPipeline({
      rawInput: sampleProfile,
      task: hybridTask,
      networkOnline: true,
      consent: DEFAULT_CONSENT_POLICY,
    });

    expect(outcome.decision.selectedMode).toBe("HYBRID");
    expect(outcome.remoteResponse?.recommendation_code).toBe("REC_BUFFER_REBALANCE");
    expect(outcome.reconstructed.personalizedSummary).toContain("Aarav Mehta");

    const sentBody = fetchSpy.mock.calls[0][1]?.body as string;
    expect(sentBody).not.toContain("Aarav Mehta");
    expect(sentBody).not.toContain("000-12-3456");
    fetchSpy.mockRestore();
  });
});
