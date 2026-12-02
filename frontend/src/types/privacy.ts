export type SensitivityLevel =
  | "PUBLIC"
  | "INTERNAL"
  | "PERSONAL"
  | "SENSITIVE"
  | "HIGHLY_SENSITIVE";

export type FieldCategory =
  | "IDENTIFIER"
  | "CONTACT"
  | "DEMOGRAPHIC"
  | "LOCATION"
  | "FINANCIAL"
  | "GOVERNMENT_ID"
  | "HEALTH"
  | "PREFERENCE"
  | "GENERAL";

export type ClassificationMethod = "RULE_BASED" | "HEURISTIC_ML";

export interface ClassificationRule {
  id: string;
  name: string;
  keyPatterns: string[];
  valuePattern?: RegExp;
  category: FieldCategory;
  level: SensitivityLevel;
  reason: string;
  enabled: boolean;
}

export interface FieldClassification {
  field: string;
  category: FieldCategory;
  sensitivity: SensitivityLevel;
  reason: string;
  ruleUsed: string;
  confidence: number;
  method: ClassificationMethod;
  minimizable: boolean;
}

export interface ClassificationSummary {
  totalFields: number;
  byLevel: Record<SensitivityLevel, number>;
  highestSensitivity: SensitivityLevel;
  fields: FieldClassification[];
}

export type ExecutionMode = "LOCAL" | "REMOTE" | "HYBRID" | "OFFLINE_FALLBACK";

export interface TaskSpecification {
  id: string;
  name: string;
  description: string;
  scenarioLabel: "LOCAL ONLY" | "HYBRID COMPUTATION" | "REMOTE COMPUTATION";
  requiredInputs: string[];
  maxAllowedRemoteSensitivity: SensitivityLevel;
  localExecutionSupported: boolean;
  remoteExecutionRequired: boolean;
  remoteEndpoint?: string;
  computationalResource: "LOW_BROWSER" | "MEDIUM_BROWSER" | "SERVER_COHORT_MODEL";
  minimumInfoNeeded: string[];
  offlineCompatible: boolean;
  requiresReconstruction: boolean;
  residualPrivacyNotes: string;
}

export interface UserConsentPolicy {
  allowRemoteComputation: boolean;
  allowHybridComputation: boolean;
  allowPseudonymization: boolean;
  strictLocalOnlyMode: boolean;
  autoRetryOfflineQueue: boolean;
}

export interface DecisionRuleTrace {
  rule: string;
  passed: boolean;
  detail: string;
}

export interface ExecutionDecision {
  taskId: string;
  selectedMode: ExecutionMode;
  reason: string;
  alternativeModes: { mode: ExecutionMode; available: boolean; note: string }[];
  ruleTrace: DecisionRuleTrace[];
  consentVerified: boolean;
  networkOnline: boolean;
  timestamp: string;
}

export interface MinimizedFeatures {
  pseudonym_id: string;
  income_bracket: "low" | "lower_middle" | "middle" | "upper_middle" | "high";
  dti_band: "healthy" | "moderate" | "elevated" | "critical";
  savings_rate_band: "negative" | "low" | "adequate" | "strong";
  expense_ratio_band: "lean" | "balanced" | "stretched" | "overspending";
  age_group?: "18-25" | "26-35" | "36-50" | "51-65" | "65+";
  region_tier?: "tier_1_metro" | "tier_2_city" | "tier_3_regional" | "unknown";
  risk_appetite?: "conservative" | "moderate" | "growth";
}

export interface MinimizationReport {
  originalFieldCount: number;
  selectedFields: string[];
  excludedFields: string[];
  transformations: {
    field: string;
    technique: "FILTERED" | "MASKED" | "COARSE_BUCKET" | "FEATURE_EXTRACTED" | "PSEUDONYMIZED";
    detail: string;
  }[];
  originalPayloadBytes: number;
  minimizedPayloadBytes: number;
  reductionPercentage: number;
  transmissionReason: string;
  residualRisks: string[];
  minimizedPayload: {
    task_id: string;
    execution_mode: "HYBRID" | "REMOTE";
    features: MinimizedFeatures;
    consent_granted: boolean;
  };
}

export interface LocalComputationResult {
  debtToIncomeRatio: number;
  savingsRate: number;
  expenseRatio: number;
  monthlySurplus: number;
  emergencyRunwayMonths: number;
  financialHealthTier: "STRONG" | "STABLE" | "CAUTIOUS" | "STRAINED";
  localRiskFlags: string[];
  derivedFeatures: Omit<MinimizedFeatures, "pseudonym_id">;
}

export interface RemoteComputeResponse {
  task_id: string;
  pseudonym_id: string;
  recommendation_code: string;
  result_category: string;
  resilience_index?: number;
  cohort_percentile?: number;
  credit_resilience_score?: number;
  cohort_benchmark: {
    income_bracket: string;
    cohort_median_savings_rate?: number;
    regional_cost_factor: number;
  };
  general_guidance: string;
  reconstruction_hints?: {
    apply_local_income_multiplier?: boolean;
    personalize_with_local_debt?: boolean;
  };
}

export interface ReconstructedResult {
  headline: string;
  personalizedSummary: string;
  actionItems: string[];
  metrics: { label: string; value: string; source: "LOCAL" | "REMOTE" | "RECONSTRUCTED" }[];
  privacyGuaranteeNote: string;
}

export interface NetworkEvent {
  id: string;
  timestamp: string;
  destination: string;
  endpoint: string;
  method: "GET" | "POST" | "LOCAL_NO_NET";
  executionType: ExecutionMode;
  status: "SUCCESS" | "BLOCKED" | "FAILED" | "LOCAL_ONLY" | "QUEUED_OFFLINE";
  httpStatus?: number;
  payloadBytes: number;
  latencyMs: number;
  categoriesTransmitted: string[];
  categoriesExcluded: string[];
  redactedPayloadPreview: string;
  errorMessage?: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  taskId: string;
  taskName: string;
  executionMode: ExecutionMode;
  highestSensitivity: SensitivityLevel;
  originalFieldsCount: number;
  transmittedFieldsCount: number;
  reductionPercentage: number;
  networkCallMade: boolean;
  status: "COMPLETED" | "QUEUED_OFFLINE" | "BLOCKED" | "FAILED";
  summary: string;
}

export interface OfflineQueuedTask {
  id: string;
  createdAt: string;
  taskId: string;
  minimizedPayload: MinimizationReport["minimizedPayload"];
  localResult: LocalComputationResult;
  minimizationReport: MinimizationReport;
  status: "PENDING" | "RETRYING" | "SYNCED" | "CANCELLED";
  retryCount: number;
}

export interface ExecutionTimelineStep {
  step: string;
  status: "DONE" | "SKIPPED" | "ACTIVE" | "ERROR";
  durationMs: number;
  detail: string;
}

export interface PipelineExecutionOutcome {
  id: string;
  task: TaskSpecification;
  classification: ClassificationSummary;
  decision: ExecutionDecision;
  localResult: LocalComputationResult;
  minimizationReport?: MinimizationReport;
  remoteResponse?: RemoteComputeResponse;
  reconstructed: ReconstructedResult;
  timeline: ExecutionTimelineStep[];
  queuedOffline?: boolean;
}
