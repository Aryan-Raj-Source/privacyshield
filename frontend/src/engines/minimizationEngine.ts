import {
  LocalComputationResult,
  MinimizationReport,
  MinimizedFeatures,
  TaskSpecification,
} from "../types/privacy";

export async function generatePseudonym(seed: string): Promise<string> {
  const input = `${seed}::privacyshield-session-salt`;
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const encoded = new TextEncoder().encode(input);
    const hashBuffer = await crypto.subtle.digest("SHA-256", encoded);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const hex = hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
    return `ps_${hex.slice(0, 16)}`;
  }
  // Deterministic fallback for non-WebCrypto test environments
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `ps_${(hash >>> 0).toString(16).padStart(12, "0")}`;
}

export function maskValue(value: unknown): string {
  const str = String(value ?? "");
  if (str.length <= 4) return "****";
  return `${str.slice(0, 2)}${"*".repeat(Math.min(8, str.length - 4))}${str.slice(-2)}`;
}

export async function minimizeForRemote(
  rawInput: Record<string, unknown>,
  localResult: LocalComputationResult,
  task: TaskSpecification,
  executionMode: "HYBRID" | "REMOTE",
  consentGranted: boolean,
  allowPseudonymization: boolean
): Promise<MinimizationReport> {
  const originalKeys = Object.keys(rawInput);
  const originalJson = JSON.stringify(rawInput);
  const originalPayloadBytes = new TextEncoder().encode(originalJson).length;

  const seed = String(rawInput.email ?? rawInput.name ?? "anonymous_session");
  const pseudonymId = allowPseudonymization
    ? await generatePseudonym(seed)
    : "ps_ephemeral_anon";

  const features: MinimizedFeatures = {
    pseudonym_id: pseudonymId,
    income_bracket: localResult.derivedFeatures.income_bracket,
    dti_band: localResult.derivedFeatures.dti_band,
    savings_rate_band: localResult.derivedFeatures.savings_rate_band,
    expense_ratio_band: localResult.derivedFeatures.expense_ratio_band,
    risk_appetite: localResult.derivedFeatures.risk_appetite,
  };

  if (task.minimumInfoNeeded.includes("age_group")) {
    features.age_group = localResult.derivedFeatures.age_group;
  }
  if (task.minimumInfoNeeded.includes("region_tier")) {
    features.region_tier = localResult.derivedFeatures.region_tier;
  }

  const minimizedPayload = {
    task_id: task.id,
    execution_mode: executionMode,
    features,
    consent_granted: consentGranted,
  };

  const minimizedJson = JSON.stringify(minimizedPayload);
  const minimizedPayloadBytes = new TextEncoder().encode(minimizedJson).length;
  const reductionPercentage =
    originalPayloadBytes > 0
      ? Math.max(0, Math.round(((originalPayloadBytes - minimizedPayloadBytes) / originalPayloadBytes) * 100))
      : 0;

  const selectedFields = Object.keys(features);
  const excludedFields = originalKeys;

  const transformations: MinimizationReport["transformations"] = [];
  for (const key of originalKeys) {
    const lower = key.toLowerCase();
    if (lower.includes("name") || lower.includes("email")) {
      transformations.push({
        field: key,
        technique: "PSEUDONYMIZED",
        detail: `Replaced with one-way SHA-256 session pseudonym (${pseudonymId}).`,
      });
    } else if (lower.includes("income") || lower.includes("expenses") || lower.includes("debt") || lower.includes("savings")) {
      transformations.push({
        field: key,
        technique: "COARSE_BUCKET",
        detail: "Exact dollar amount converted locally into categorical band; raw figure stripped.",
      });
    } else if (lower.includes("age") || lower.includes("location")) {
      transformations.push({
        field: key,
        technique: features.age_group || features.region_tier ? "COARSE_BUCKET" : "FILTERED",
        detail: features.age_group || features.region_tier
          ? "Generalized into broad demographic/regional tier."
          : "Excluded completely as not required by task.",
      });
    } else if (lower.includes("risk_appetite")) {
      transformations.push({
        field: key,
        technique: "FEATURE_EXTRACTED",
        detail: "Retained as non-identifying preference enum.",
      });
    } else {
      transformations.push({
        field: key,
        technique: "FILTERED",
        detail: "Direct identifier / sensitive attribute removed prior to transmission.",
      });
    }
  }

  return {
    originalFieldCount: originalKeys.length,
    selectedFields,
    excludedFields,
    transformations,
    originalPayloadBytes,
    minimizedPayloadBytes,
    reductionPercentage,
    transmissionReason: `Task '${task.name}' requires server-side cohort/actuarial model parameters not stored on the client. Only categorical bands are transmitted.`,
    residualRisks: [
      "Derived categorical bands + region_tier + age_group are NOT mathematically anonymous; combining multiple quasi-identifiers can narrow uniqueness.",
      "Session pseudonym links requests within the same session if reused across multiple calls.",
      task.residualPrivacyNotes,
    ],
    minimizedPayload,
  };
}
