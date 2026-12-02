import {
  ClassificationSummary,
  DecisionRuleTrace,
  ExecutionDecision,
  ExecutionMode,
  TaskSpecification,
  UserConsentPolicy,
} from "../types/privacy";

export interface DecisionInput {
  task: TaskSpecification;
  classification: ClassificationSummary;
  networkOnline: boolean;
  consent: UserConsentPolicy;
}

export function evaluateExecutionDecision(input: DecisionInput): ExecutionDecision {
  const { task, classification, networkOnline, consent } = input;
  const trace: DecisionRuleTrace[] = [];

  const hasHighlySensitive =
    classification.byLevel.HIGHLY_SENSITIVE > 0 || classification.byLevel.SENSITIVE > 0;

  trace.push({
    rule: "Sensitivity Assessment",
    passed: true,
    detail: `Highest detected sensitivity: ${classification.highestSensitivity} (${classification.totalFields} fields scanned).`,
  });

  trace.push({
    rule: "Local Capability Check",
    passed: task.localExecutionSupported,
    detail: task.localExecutionSupported
      ? "Browser engine supports local preprocessing/execution for this task."
      : "Task requires server-side cohort/actuarial model not available locally.",
  });

  trace.push({
    rule: "Remote Requirement Check",
    passed: !task.remoteExecutionRequired,
    detail: task.remoteExecutionRequired
      ? "Task requires remote cohort/model weights."
      : "Task can be completed 100% locally without network egress.",
  });

  trace.push({
    rule: "Network Connectivity",
    passed: networkOnline,
    detail: networkOnline ? "Browser is online." : "Browser is offline / restricted connectivity.",
  });

  trace.push({
    rule: "User Consent & Policy",
    passed: !consent.strictLocalOnlyMode && (consent.allowRemoteComputation || !task.remoteExecutionRequired),
    detail: consent.strictLocalOnlyMode
      ? "Strict Local-Only mode is enabled by user policy."
      : consent.allowRemoteComputation
      ? "User consented to minimized remote transmission."
      : "Remote transmission disabled by user consent settings.",
  });

  let selectedMode: ExecutionMode = "LOCAL";
  let reason = "";

  // Case 1: Task does not require remote execution -> ALWAYS LOCAL
  if (!task.remoteExecutionRequired && task.localExecutionSupported) {
    selectedMode = "LOCAL";
    reason =
      "Task does not require external cohort data and local browser computation is sufficient. Keeping all sensitive data on-device eliminates transmission risk.";
  }
  // Case 2: Strict local-only mode or missing remote consent
  else if (consent.strictLocalOnlyMode || !consent.allowRemoteComputation) {
    if (task.localExecutionSupported) {
      selectedMode = "LOCAL";
      reason =
        "User policy/consent blocks remote transmission. Falling back to local-only computation.";
    } else {
      selectedMode = "OFFLINE_FALLBACK";
      reason =
        "Remote computation is required, but user consent/local-only policy prohibits transmission. Task held locally without egress.";
    }
  }
  // Case 3: Network is offline
  else if (!networkOnline) {
    selectedMode = "OFFLINE_FALLBACK";
    reason = task.offlineCompatible
      ? "Network is offline. Executing local preprocessing now and safely queueing minimized payload for consent-checked sync."
      : "Network is offline and task requires remote model. Holding task in offline fallback mode.";
  }
  // Case 4: Hybrid (local preprocessing + minimized remote + local reconstruction)
  else if (task.localExecutionSupported && task.remoteExecutionRequired && consent.allowHybridComputation) {
    selectedMode = "HYBRID";
    reason = hasHighlySensitive
      ? "Raw profile contains SENSITIVE/HIGHLY_SENSITIVE fields. Browser will preprocess locally, strip PII into coarse bands, send minimized payload remotely, and reconstruct personalized output locally."
      : "Hybrid pipeline selected: local feature extraction + remote cohort scoring + local reconstruction.";
  }
  // Case 5: Remote (with mandatory minimization)
  else {
    selectedMode = "REMOTE";
    reason =
      "Task requires server-side model execution. Browser will enforce mandatory data minimization before transmitting categorical features.";
  }

  const alternativeModes: ExecutionDecision["alternativeModes"] = [
    {
      mode: "LOCAL",
      available: task.localExecutionSupported,
      note: task.localExecutionSupported
        ? "Zero network egress; omits server cohort benchmarks."
        : "Not supported for this task's server-side model.",
    },
    {
      mode: "HYBRID",
      available: task.localExecutionSupported && task.remoteExecutionRequired && networkOnline,
      note: "Best balance of privacy minimization and cohort intelligence.",
    },
    {
      mode: "REMOTE",
      available: task.remoteExecutionRequired && networkOnline && consent.allowRemoteComputation,
      note: "Uses minimized categorical payload only; raw PII is always blocked.",
    },
    {
      mode: "OFFLINE_FALLBACK",
      available: true,
      note: "Safe local execution / queue when offline or policy-restricted.",
    },
  ];

  return {
    taskId: task.id,
    selectedMode,
    reason,
    alternativeModes,
    ruleTrace: trace,
    consentVerified: consent.allowRemoteComputation && !consent.strictLocalOnlyMode,
    networkOnline,
    timestamp: new Date().toISOString(),
  };
}
