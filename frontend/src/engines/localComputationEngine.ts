import { LocalComputationResult, MinimizedFeatures } from "../types/privacy";

function toNumber(value: unknown, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

export function bucketIncome(monthlyIncome: number): MinimizedFeatures["income_bracket"] {
  if (monthlyIncome < 3000) return "low";
  if (monthlyIncome < 5500) return "lower_middle";
  if (monthlyIncome < 9000) return "middle";
  if (monthlyIncome < 14000) return "upper_middle";
  return "high";
}

export function bucketDti(dti: number): MinimizedFeatures["dti_band"] {
  if (dti <= 0.15) return "healthy";
  if (dti <= 0.35) return "moderate";
  if (dti <= 0.55) return "elevated";
  return "critical";
}

export function bucketSavingsRate(rate: number): MinimizedFeatures["savings_rate_band"] {
  if (rate < 0) return "negative";
  if (rate < 0.1) return "low";
  if (rate < 0.25) return "adequate";
  return "strong";
}

export function bucketExpenseRatio(ratio: number): MinimizedFeatures["expense_ratio_band"] {
  if (ratio <= 0.5) return "lean";
  if (ratio <= 0.75) return "balanced";
  if (ratio <= 0.95) return "stretched";
  return "overspending";
}

export function bucketAge(age: number): MinimizedFeatures["age_group"] {
  if (age <= 25) return "18-25";
  if (age <= 35) return "26-35";
  if (age <= 50) return "36-50";
  if (age <= 65) return "51-65";
  return "65+";
}

export function classifyRegionTier(location: string): MinimizedFeatures["region_tier"] {
  const loc = location.toLowerCase();
  if (/new york|san francisco|london|tokyo|seattle|boston|los angeles/.test(loc)) {
    return "tier_1_metro";
  }
  if (/austin|denver|chicago|atlanta|bangalore|toronto|berlin/.test(loc)) {
    return "tier_2_city";
  }
  if (loc.trim().length > 0) {
    return "tier_3_regional";
  }
  return "unknown";
}

export function runLocalComputation(input: Record<string, unknown>): LocalComputationResult {
  const monthlyIncome = Math.max(1, toNumber(input.monthly_income, 1));
  const monthlyExpenses = toNumber(input.monthly_expenses, 0);
  const existingDebt = toNumber(input.existing_debt, 0);
  const liquidSavings = toNumber(input.liquid_savings, 0);
  const age = toNumber(input.age, 30);
  const location = String(input.location ?? "");
  const rawRisk = String(input.risk_appetite ?? "moderate").toLowerCase();
  const riskAppetite: MinimizedFeatures["risk_appetite"] =
    rawRisk === "conservative" || rawRisk === "growth" ? rawRisk : "moderate";

  const annualIncome = monthlyIncome * 12;
  const debtToIncomeRatio = Number((existingDebt / annualIncome).toFixed(3));
  const monthlySurplus = Number((monthlyIncome - monthlyExpenses).toFixed(2));
  const savingsRate = Number((monthlySurplus / monthlyIncome).toFixed(3));
  const expenseRatio = Number((monthlyExpenses / monthlyIncome).toFixed(3));
  const emergencyRunwayMonths =
    monthlyExpenses > 0 ? Number((liquidSavings / monthlyExpenses).toFixed(1)) : 12;

  const localRiskFlags: string[] = [];
  if (debtToIncomeRatio > 0.4) {
    localRiskFlags.push("High Debt-to-Annual-Income ratio (>40%)");
  }
  if (savingsRate < 0.05) {
    localRiskFlags.push("Low or negative monthly savings margin (<5%)");
  }
  if (emergencyRunwayMonths < 3) {
    localRiskFlags.push("Emergency liquidity runway under 3 months");
  }
  if (expenseRatio > 0.85) {
    localRiskFlags.push("Fixed/discretionary expense ratio exceeds 85% of income");
  }

  let financialHealthTier: LocalComputationResult["financialHealthTier"] = "STRONG";
  if (localRiskFlags.length >= 3 || savingsRate < 0) {
    financialHealthTier = "STRAINED";
  } else if (localRiskFlags.length === 2) {
    financialHealthTier = "CAUTIOUS";
  } else if (localRiskFlags.length === 1) {
    financialHealthTier = "STABLE";
  }

  return {
    debtToIncomeRatio,
    savingsRate,
    expenseRatio,
    monthlySurplus,
    emergencyRunwayMonths,
    financialHealthTier,
    localRiskFlags,
    derivedFeatures: {
      income_bracket: bucketIncome(monthlyIncome),
      dti_band: bucketDti(debtToIncomeRatio),
      savings_rate_band: bucketSavingsRate(savingsRate),
      expense_ratio_band: bucketExpenseRatio(expenseRatio),
      age_group: bucketAge(age),
      region_tier: classifyRegionTier(location),
      risk_appetite: riskAppetite,
    },
  };
}
