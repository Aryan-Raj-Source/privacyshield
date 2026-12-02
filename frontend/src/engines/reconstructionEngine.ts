import {
  LocalComputationResult,
  ReconstructedResult,
  RemoteComputeResponse,
  TaskSpecification,
} from "../types/privacy";

export function reconstructResult(
  rawInput: Record<string, unknown>,
  localResult: LocalComputationResult,
  task: TaskSpecification,
  remoteResponse?: RemoteComputeResponse
): ReconstructedResult {
  const displayName = String(rawInput.name || "User");
  const monthlyIncome = Number(rawInput.monthly_income || 0);
  const monthlyExpenses = Number(rawInput.monthly_expenses || 0);
  const existingDebt = Number(rawInput.existing_debt || 0);
  const liquidSavings = Number(rawInput.liquid_savings || 0);

  if (!remoteResponse) {
    return {
      headline: `Local Financial Health Assessment: ${localResult.financialHealthTier}`,
      personalizedSummary: `${displayName}, your browser computed a debt-to-income ratio of ${(
        localResult.debtToIncomeRatio * 100
      ).toFixed(1)}% and a savings rate of ${(localResult.savingsRate * 100).toFixed(
        1
      )}% with $${localResult.monthlySurplus.toLocaleString()}/mo surplus. Zero bytes left your device.`,
      actionItems:
        localResult.localRiskFlags.length > 0
          ? localResult.localRiskFlags.map((flag) => `Address locally detected flag: ${flag}.`)
          : ["Maintain current savings discipline and emergency buffer."],
      metrics: [
        {
          label: "Debt-to-Income",
          value: `${(localResult.debtToIncomeRatio * 100).toFixed(1)}%`,
          source: "LOCAL",
        },
        {
          label: "Savings Rate",
          value: `${(localResult.savingsRate * 100).toFixed(1)}%`,
          source: "LOCAL",
        },
        {
          label: "Emergency Runway",
          value: `${localResult.emergencyRunwayMonths} mo`,
          source: "LOCAL",
        },
      ],
      privacyGuaranteeNote:
        "100% Local Execution: No raw or derived data was transmitted over the network.",
    };
  }

  const cohortMedianSavings = remoteResponse.cohort_benchmark.cohort_median_savings_rate;
  const targetSavingsAmount = cohortMedianSavings
    ? Math.round(monthlyIncome * cohortMedianSavings)
    : Math.round(monthlyIncome * 0.2);

  const recommendedEmergencyTarget = Math.round(
    monthlyExpenses * 6 * remoteResponse.cohort_benchmark.regional_cost_factor
  );
  const emergencyGap = Math.max(0, recommendedEmergencyTarget - liquidSavings);

  const actionItems: string[] = [remoteResponse.general_guidance];

  if (remoteResponse.recommendation_code === "REC_DEBT_CONSOLIDATE" && existingDebt > 0) {
    const suggestedMonthlyPaydown = Math.max(100, Math.round(existingDebt * 0.04));
    actionItems.push(
      `Local Reconstruction: Allocating ~$${suggestedMonthlyPaydown.toLocaleString()}/mo toward your $${existingDebt.toLocaleString()} debt will accelerate DTI recovery.`
    );
  } else if (emergencyGap > 0) {
    actionItems.push(
      `Local Reconstruction: Based on your regional cost factor (${remoteResponse.cohort_benchmark.regional_cost_factor}x), your personalized 6-month buffer target is $${recommendedEmergencyTarget.toLocaleString()} ($${emergencyGap.toLocaleString()} remaining).`
    );
  } else {
    actionItems.push(
      `Local Reconstruction: Your $${liquidSavings.toLocaleString()} liquid reserve exceeds the regional 6-month target of $${recommendedEmergencyTarget.toLocaleString()}.`
    );
  }

  if (cohortMedianSavings !== undefined) {
    actionItems.push(
      `Cohort Benchmark Match: Peers in the '${remoteResponse.cohort_benchmark.income_bracket}' bracket save ~${Math.round(
        cohortMedianSavings * 100
      )}% (~$${targetSavingsAmount.toLocaleString()}/mo at your exact income).`
    );
  }

  const scoreValue =
    remoteResponse.resilience_index ??
    remoteResponse.cohort_percentile ??
    remoteResponse.credit_resilience_score ??
    0;

  return {
    headline: `${task.name}: ${remoteResponse.result_category.replace(/_/g, " ")}`,
    personalizedSummary: `${displayName}, the server returned recommendation code '${remoteResponse.recommendation_code}' using only your minimized categorical bands. Your browser reconstructed exact dollar targets locally without exposing your income ($${monthlyIncome.toLocaleString()}), debt ($${existingDebt.toLocaleString()}), or identity.`,
    actionItems,
    metrics: [
      {
        label: "Remote Model Score",
        value: `${scoreValue}/100`,
        source: "REMOTE",
      },
      {
        label: "Local DTI Ratio",
        value: `${(localResult.debtToIncomeRatio * 100).toFixed(1)}%`,
        source: "LOCAL",
      },
      {
        label: "Reconstructed Buffer Target",
        value: `$${recommendedEmergencyTarget.toLocaleString()}`,
        source: "RECONSTRUCTED",
      },
    ],
    privacyGuaranteeNote:
      "Hybrid Reconstruction: Personalized dollar figures were computed exclusively in your browser by combining remote cohort codes with local memory.",
  };
}
