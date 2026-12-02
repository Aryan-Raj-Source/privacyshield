import { classifyDataset } from "../engines/classificationEngine";
import { evaluateExecutionDecision } from "../engines/decisionEngine";
import { runLocalComputation } from "../engines/localComputationEngine";
import { minimizeForRemote } from "../engines/minimizationEngine";
import { reconstructResult } from "../engines/reconstructionEngine";
import {
  AuditLogEntry,
  ClassificationRule,
  ExecutionTimelineStep,
  OfflineQueuedTask,
  PipelineExecutionOutcome,
  RemoteComputeResponse,
  TaskSpecification,
  UserConsentPolicy,
} from "../types/privacy";
import { apiClient } from "./apiClient";
import { networkMonitor } from "./networkMonitor";
import { storageService } from "./storageService";

export async function runPrivacyPipeline(params: {
  rawInput: Record<string, unknown>;
  task: TaskSpecification;
  networkOnline: boolean;
  consent: UserConsentPolicy;
  rules?: ClassificationRule[];
}): Promise<PipelineExecutionOutcome> {
  const { rawInput, task, networkOnline, consent, rules } = params;
  const timeline: ExecutionTimelineStep[] = [];
  const execId = `exec_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

  // 1. Sensitivity Classification
  const t0 = performance.now();
  const classification = classifyDataset(rawInput, rules);
  timeline.push({
    step: "Sensitivity Classification",
    status: "DONE",
    durationMs: Math.max(1, Math.round(performance.now() - t0)),
    detail: `Classified ${classification.totalFields} fields (highest: ${classification.highestSensitivity}).`,
  });

  // 2. Execution Decision Engine
  const t1 = performance.now();
  const decision = evaluateExecutionDecision({
    task,
    classification,
    networkOnline,
    consent,
  });
  timeline.push({
    step: "Execution Decision Engine",
    status: "DONE",
    durationMs: Math.max(1, Math.round(performance.now() - t1)),
    detail: `Selected ${decision.selectedMode} mode.`,
  });

  // 3. Local Computation / Preprocessing
  const t2 = performance.now();
  const localResult = runLocalComputation(rawInput);
  timeline.push({
    step: "Local Browser Computation",
    status: "DONE",
    durationMs: Math.max(1, Math.round(performance.now() - t2)),
    detail: `Computed DTI ${(localResult.debtToIncomeRatio * 100).toFixed(1)}%, savings rate ${(
      localResult.savingsRate * 100
    ).toFixed(1)}%, tier ${localResult.financialHealthTier}.`,
  });

  // 4. Local-Only Path
  if (decision.selectedMode === "LOCAL") {
    networkMonitor.recordEvent({
      destination: "browser://local-engine",
      endpoint: "LOCAL_MEMORY_ONLY",
      method: "LOCAL_NO_NET",
      executionType: "LOCAL",
      status: "LOCAL_ONLY",
      payloadBytes: 0,
      latencyMs: 0,
      categoriesTransmitted: [],
      categoriesExcluded: Object.keys(rawInput),
      redactedPayloadPreview: "// Zero bytes transmitted — executed 100% in browser",
    });

    timeline.push({
      step: "Data Minimization & Remote Egress",
      status: "SKIPPED",
      durationMs: 0,
      detail: "Skipped — 100% local execution requires zero network transmission.",
    });

    const reconstructed = reconstructResult(rawInput, localResult, task);
    timeline.push({
      step: "Result Output",
      status: "DONE",
      durationMs: 1,
      detail: "Generated local-only personalized assessment.",
    });

    const audit: AuditLogEntry = {
      id: execId,
      timestamp: new Date().toISOString(),
      taskId: task.id,
      taskName: task.name,
      executionMode: "LOCAL",
      highestSensitivity: classification.highestSensitivity,
      originalFieldsCount: classification.totalFields,
      transmittedFieldsCount: 0,
      reductionPercentage: 100,
      networkCallMade: false,
      status: "COMPLETED",
      summary: reconstructed.headline,
    };
    await storageService.addAuditLog(audit);

    return {
      id: execId,
      task,
      classification,
      decision,
      localResult,
      reconstructed,
      timeline,
    };
  }

  // 5. Data Minimization (for HYBRID, REMOTE, or OFFLINE_FALLBACK)
  const t3 = performance.now();
  const minimizationReport = await minimizeForRemote(
    rawInput,
    localResult,
    task,
    decision.selectedMode === "HYBRID" ? "HYBRID" : "REMOTE",
    decision.consentVerified,
    consent.allowPseudonymization
  );
  timeline.push({
    step: "Data Minimization",
    status: "DONE",
    durationMs: Math.max(1, Math.round(performance.now() - t3)),
    detail: `Reduced payload by ${minimizationReport.reductionPercentage}% (${minimizationReport.originalFieldCount} raw fields -> ${minimizationReport.selectedFields.length} categorical features).`,
  });

  // 6. Offline Fallback Path
  if (decision.selectedMode === "OFFLINE_FALLBACK") {
    const queuedTask: OfflineQueuedTask = {
      id: `queue_${Date.now()}`,
      createdAt: new Date().toISOString(),
      taskId: task.id,
      minimizedPayload: minimizationReport.minimizedPayload,
      localResult,
      minimizationReport,
      status: decision.consentVerified && task.offlineCompatible ? "PENDING" : "CANCELLED",
      retryCount: 0,
    };

    if (decision.consentVerified && task.offlineCompatible) {
      await storageService.saveOfflineTask(queuedTask);
    }

    networkMonitor.recordEvent({
      destination: "indexeddb://offline-queue",
      endpoint: "/api/compute (deferred)",
      method: "LOCAL_NO_NET",
      executionType: "OFFLINE_FALLBACK",
      status: "QUEUED_OFFLINE",
      payloadBytes: minimizationReport.minimizedPayloadBytes,
      latencyMs: 0,
      categoriesTransmitted: [],
      categoriesExcluded: minimizationReport.excludedFields,
      redactedPayloadPreview: JSON.stringify(minimizationReport.minimizedPayload, null, 2),
    });

    const reconstructed = reconstructResult(rawInput, localResult, task);
    timeline.push({
      step: "Offline Fallback & Safe Queue",
      status: "DONE",
      durationMs: 1,
      detail: decision.consentVerified
        ? "Minimized payload queued safely in IndexedDB; raw PII never queued."
        : "Consent not granted; held locally without queueing.",
    });

    await storageService.addAuditLog({
      id: execId,
      timestamp: new Date().toISOString(),
      taskId: task.id,
      taskName: task.name,
      executionMode: "OFFLINE_FALLBACK",
      highestSensitivity: classification.highestSensitivity,
      originalFieldsCount: classification.totalFields,
      transmittedFieldsCount: 0,
      reductionPercentage: minimizationReport.reductionPercentage,
      networkCallMade: false,
      status: "QUEUED_OFFLINE",
      summary: "Executed local fallback; minimized payload queued for connectivity.",
    });

    return {
      id: execId,
      task,
      classification,
      decision,
      localResult,
      minimizationReport,
      reconstructed,
      timeline,
      queuedOffline: true,
    };
  }

  // 7. Remote Execution (HYBRID or REMOTE)
  let remoteResponse: RemoteComputeResponse | undefined;
  const t4 = performance.now();
  try {
    remoteResponse = await apiClient.executeRemoteCompute(
      minimizationReport,
      decision.selectedMode
    );
    timeline.push({
      step: "Remote Computation",
      status: "DONE",
      durationMs: Math.max(1, Math.round(performance.now() - t4)),
      detail: `Server returned '${remoteResponse.recommendation_code}' (${remoteResponse.result_category}).`,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Remote compute failed";
    timeline.push({
      step: "Remote Computation",
      status: "ERROR",
      durationMs: Math.max(1, Math.round(performance.now() - t4)),
      detail: `Remote call failed (${msg}); falling back to local reconstruction.`,
    });
    const fallbackReconstructed = reconstructResult(rawInput, localResult, task);
    await storageService.addAuditLog({
      id: execId,
      timestamp: new Date().toISOString(),
      taskId: task.id,
      taskName: task.name,
      executionMode: decision.selectedMode,
      highestSensitivity: classification.highestSensitivity,
      originalFieldsCount: classification.totalFields,
      transmittedFieldsCount: minimizationReport.selectedFields.length,
      reductionPercentage: minimizationReport.reductionPercentage,
      networkCallMade: true,
      status: "FAILED",
      summary: `Remote error: ${msg}`,
    });
    return {
      id: execId,
      task,
      classification,
      decision,
      localResult,
      minimizationReport,
      reconstructed: fallbackReconstructed,
      timeline,
    };
  }

  // 8. Browser-Side Result Reconstruction
  const t5 = performance.now();
  const reconstructed = reconstructResult(rawInput, localResult, task, remoteResponse);
  timeline.push({
    step: "Browser Result Reconstruction",
    status: "DONE",
    durationMs: Math.max(1, Math.round(performance.now() - t5)),
    detail: "Combined remote cohort code with local context in browser memory.",
  });

  await storageService.addAuditLog({
    id: execId,
    timestamp: new Date().toISOString(),
    taskId: task.id,
    taskName: task.name,
    executionMode: decision.selectedMode,
    highestSensitivity: classification.highestSensitivity,
    originalFieldsCount: classification.totalFields,
    transmittedFieldsCount: minimizationReport.selectedFields.length,
    reductionPercentage: minimizationReport.reductionPercentage,
    networkCallMade: true,
    status: "COMPLETED",
    summary: reconstructed.headline,
  });

  return {
    id: execId,
    task,
    classification,
    decision,
    localResult,
    minimizationReport,
    remoteResponse,
    reconstructed,
    timeline,
  };
}

export async function flushOfflineQueue(
  consent: UserConsentPolicy
): Promise<{ synced: number; failed: number }> {
  if (!consent.allowRemoteComputation || consent.strictLocalOnlyMode) {
    return { synced: 0, failed: 0 };
  }
  const queue = await storageService.getOfflineQueue();
  const pending = queue.filter((q) => q.status === "PENDING");
  let synced = 0;
  let failed = 0;

  for (const item of pending) {
    try {
      await apiClient.executeRemoteCompute(item.minimizationReport, "HYBRID");
      await storageService.saveOfflineTask({ ...item, status: "SYNCED" });
      synced += 1;
    } catch {
      await storageService.saveOfflineTask({
        ...item,
        retryCount: item.retryCount + 1,
      });
      failed += 1;
    }
  }
  return { synced, failed };
}
