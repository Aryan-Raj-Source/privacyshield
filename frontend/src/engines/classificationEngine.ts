import {
  ClassificationRule,
  ClassificationSummary,
  FieldClassification,
  SensitivityLevel,
} from "../types/privacy";

export const SENSITIVITY_RANK: Record<SensitivityLevel, number> = {
  PUBLIC: 1,
  INTERNAL: 2,
  PERSONAL: 3,
  SENSITIVE: 4,
  HIGHLY_SENSITIVE: 5,
};

export const DEFAULT_CLASSIFICATION_RULES: ClassificationRule[] = [
  {
    id: "rule_gov_id",
    name: "Government & National IDs",
    keyPatterns: ["ssn", "social_security", "national_id", "passport", "tax_id", "aadhaar", "pan"],
    valuePattern: /^\d{3}-\d{2}-\d{4}$/,
    category: "GOVERNMENT_ID",
    level: "HIGHLY_SENSITIVE",
    reason: "Direct government-issued identifier enabling identity theft.",
    enabled: true,
  },
  {
    id: "rule_health",
    name: "Health & Medical Attributes",
    keyPatterns: ["health", "medical", "diagnosis", "prescription", "condition", "blood_type"],
    category: "HEALTH",
    level: "HIGHLY_SENSITIVE",
    reason: "Protected health information requiring strict local-only isolation.",
    enabled: true,
  },
  {
    id: "rule_financial_exact",
    name: "Exact Financial Figures",
    keyPatterns: [
      "income",
      "salary",
      "monthly_income",
      "monthly_expenses",
      "expenses",
      "debt",
      "existing_debt",
      "savings",
      "liquid_savings",
      "bank_account",
      "credit_card",
      "balance",
    ],
    category: "FINANCIAL",
    level: "SENSITIVE",
    reason: "Quantitative financial attribute; must be bucketed or kept local.",
    enabled: true,
  },
  {
    id: "rule_contact",
    name: "Direct Contact Information",
    keyPatterns: ["email", "phone", "phone_number", "mobile"],
    valuePattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    category: "CONTACT",
    level: "SENSITIVE",
    reason: "Direct personal contact channel; excluded from remote payloads.",
    enabled: true,
  },
  {
    id: "rule_address",
    name: "Street & Home Address",
    keyPatterns: ["address", "street", "residence", "zip", "postal"],
    category: "LOCATION",
    level: "SENSITIVE",
    reason: "Physical home address reveals exact residence.",
    enabled: true,
  },
  {
    id: "rule_identifier",
    name: "Personal Name & Handle",
    keyPatterns: ["name", "full_name", "first_name", "last_name", "username"],
    category: "IDENTIFIER",
    level: "PERSONAL",
    reason: "Direct personal identifier; replaced with session pseudonym if needed.",
    enabled: true,
  },
  {
    id: "rule_demographic",
    name: "Demographic Quasi-Identifiers",
    keyPatterns: ["age", "dob", "gender", "location", "city", "region"],
    category: "DEMOGRAPHIC",
    level: "PERSONAL",
    reason: "Quasi-identifier that can narrow cohort uniqueness when combined.",
    enabled: true,
  },
  {
    id: "rule_preference",
    name: "Non-Identifying Preferences",
    keyPatterns: ["risk_appetite", "currency", "theme", "tier", "preference"],
    category: "PREFERENCE",
    level: "INTERNAL",
    reason: "Application preference with minimal standalone re-identification risk.",
    enabled: true,
  },
];

function computeShannonEntropy(str: string): number {
  if (!str) return 0;
  const freq: Record<string, number> = {};
  for (const ch of str) {
    freq[ch] = (freq[ch] || 0) + 1;
  }
  let entropy = 0;
  const len = str.length;
  for (const count of Object.values(freq)) {
    const p = count / len;
    entropy -= p * Math.log2(p);
  }
  return entropy;
}

function heuristicMlFallback(field: string, value: unknown): FieldClassification {
  const strVal = String(value ?? "");
  const entropy = computeShannonEntropy(strVal);
  const hasDigits = /\d/.test(strVal);
  const hasSpecial = /[@._\-+]/.test(strVal);

  if (entropy > 3.5 && hasSpecial) {
    return {
      field,
      category: "CONTACT",
      sensitivity: "SENSITIVE",
      reason: `Heuristic ML: High Shannon entropy (${entropy.toFixed(2)}) with special delimiters suggests contact or token data.`,
      ruleUsed: "HEURISTIC_ENTROPY_CLASSIFIER",
      confidence: 0.78,
      method: "HEURISTIC_ML",
      minimizable: true,
    };
  }

  if (typeof value === "number" || (hasDigits && strVal.length >= 6)) {
    return {
      field,
      category: "GENERAL",
      sensitivity: "PERSONAL",
      reason: "Heuristic ML: Numeric/structured value may represent quantitative profile data.",
      ruleUsed: "HEURISTIC_NUMERIC_CLASSIFIER",
      confidence: 0.66,
      method: "HEURISTIC_ML",
      minimizable: true,
    };
  }

  return {
    field,
    category: "GENERAL",
    sensitivity: "PUBLIC",
    reason: "Heuristic ML: No sensitive pattern or high-entropy identifier detected.",
    ruleUsed: "HEURISTIC_BASELINE",
    confidence: 0.62,
    method: "HEURISTIC_ML",
    minimizable: false,
  };
}

export function classifyDataset(
  input: Record<string, unknown>,
  rules: ClassificationRule[] = DEFAULT_CLASSIFICATION_RULES
): ClassificationSummary {
  const activeRules = rules.filter((r) => r.enabled);
  const fields: FieldClassification[] = [];

  for (const [key, value] of Object.entries(input)) {
    const keyLower = key.toLowerCase();
    const strVal = String(value ?? "");

    const matchedRule = activeRules.find(
      (rule) =>
        rule.keyPatterns.some((pat) => keyLower.includes(pat)) ||
        (rule.valuePattern ? rule.valuePattern.test(strVal) : false)
    );

    if (matchedRule) {
      fields.push({
        field: key,
        category: matchedRule.category,
        sensitivity: matchedRule.level,
        reason: matchedRule.reason,
        ruleUsed: matchedRule.name,
        confidence: 0.96,
        method: "RULE_BASED",
        minimizable: matchedRule.level !== "PUBLIC",
      });
    } else {
      fields.push(heuristicMlFallback(key, value));
    }
  }

  const byLevel: Record<SensitivityLevel, number> = {
    PUBLIC: 0,
    INTERNAL: 0,
    PERSONAL: 0,
    SENSITIVE: 0,
    HIGHLY_SENSITIVE: 0,
  };

  let highest: SensitivityLevel = "PUBLIC";
  for (const f of fields) {
    byLevel[f.sensitivity] += 1;
    if (SENSITIVITY_RANK[f.sensitivity] > SENSITIVITY_RANK[highest]) {
      highest = f.sensitivity;
    }
  }

  return {
    totalFields: fields.length,
    byLevel,
    highestSensitivity: highest,
    fields,
  };
}
