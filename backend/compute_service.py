from schemas import ComputeRequest, ClassifyRequest


# Cohort reference parameters (non-PII aggregate model weights)
INCOME_BRACKET_BENCHMARKS = {
    "low": {"median_savings_rate": 0.08, "peer_resilience_base": 42},
    "lower_middle": {"median_savings_rate": 0.12, "peer_resilience_base": 54},
    "middle": {"median_savings_rate": 0.18, "peer_resilience_base": 65},
    "upper_middle": {"median_savings_rate": 0.24, "peer_resilience_base": 76},
    "high": {"median_savings_rate": 0.30, "peer_resilience_base": 85},
}

DTI_WEIGHTS = {
    "healthy": 22,
    "moderate": 10,
    "elevated": -12,
    "critical": -28,
}

SAVINGS_WEIGHTS = {
    "strong": 20,
    "adequate": 12,
    "low": -6,
    "negative": -22,
}

EXPENSE_WEIGHTS = {
    "lean": 10,
    "balanced": 4,
    "stretched": -8,
    "overspending": -18,
}

REGION_COST_MULTIPLIER = {
    "tier_1_metro": 1.18,
    "tier_2_city": 1.0,
    "tier_3_regional": 0.86,
    "unknown": 1.0,
}


def execute_remote_compute(req: ComputeRequest) -> dict:
    """Executes genuine server-side scoring/benchmarking using only minimized categorical features."""
    f = req.features
    base_info = INCOME_BRACKET_BENCHMARKS[f.income_bracket]
    score = (
        base_info["peer_resilience_base"]
        + DTI_WEIGHTS[f.dti_band]
        + SAVINGS_WEIGHTS[f.savings_rate_band]
        + EXPENSE_WEIGHTS[f.expense_ratio_band]
    )

    cost_mult = REGION_COST_MULTIPLIER[f.region_tier or "unknown"]
    adjusted_score = max(5, min(99, round(score / cost_mult)))

    if req.task_id == "hybrid_financial_advisory":
        if adjusted_score >= 75:
            rec_code = "REC_GROWTH_OPTIMIZE"
            category = "STRONG_POSITION"
            guidance = "Cohort metrics indicate capacity for diversified long-term allocation and tax-advantaged reserves."
        elif adjusted_score >= 52:
            rec_code = "REC_BUFFER_REBALANCE"
            category = "MODERATE_STABILITY"
            guidance = "Prioritize building a 4-6 month liquidity buffer while trimming discretionary outflow variance."
        else:
            rec_code = "REC_DEBT_CONSOLIDATE"
            category = "HIGH_STRAIN"
            guidance = "Focus on debt-service reduction and fixed-cost restructuring before taking on new obligations."

        return {
            "task_id": req.task_id,
            "pseudonym_id": f.pseudonym_id,
            "recommendation_code": rec_code,
            "result_category": category,
            "resilience_index": adjusted_score,
            "cohort_benchmark": {
                "income_bracket": f.income_bracket,
                "cohort_median_savings_rate": base_info["median_savings_rate"],
                "regional_cost_factor": cost_mult,
            },
            "general_guidance": guidance,
            "reconstruction_hints": {
                "apply_local_income_multiplier": True,
                "personalize_with_local_debt": True,
            },
        }

    if req.task_id == "remote_cohort_benchmark":
        percentile = max(5, min(98, adjusted_score))
        tier = "TOP_QUARTILE" if percentile >= 75 else "UPPER_MID" if percentile >= 50 else "LOWER_MID" if percentile >= 25 else "BOTTOM_QUARTILE"
        return {
            "task_id": req.task_id,
            "pseudonym_id": f.pseudonym_id,
            "recommendation_code": f"BENCH_{tier}",
            "result_category": tier,
            "cohort_percentile": percentile,
            "cohort_benchmark": {
                "income_bracket": f.income_bracket,
                "cohort_median_savings_rate": base_info["median_savings_rate"],
                "regional_cost_factor": cost_mult,
            },
            "general_guidance": f"Minimized profile ranks at the {percentile}th resilience percentile within the {f.income_bracket} cohort.",
            "reconstruction_hints": {
                "apply_local_income_multiplier": False,
                "personalize_with_local_debt": False,
            },
        }

    # remote_credit_resilience
    risk_band = "LOW_RISK" if adjusted_score >= 70 else "MEDIUM_RISK" if adjusted_score >= 45 else "ELEVATED_RISK"
    return {
        "task_id": req.task_id,
        "pseudonym_id": f.pseudonym_id,
        "recommendation_code": f"CREDIT_{risk_band}",
        "result_category": risk_band,
        "credit_resilience_score": adjusted_score,
        "cohort_benchmark": {
            "income_bracket": f.income_bracket,
            "regional_cost_factor": cost_mult,
        },
        "general_guidance": f"Remote actuarial model places minimized feature vector in {risk_band} tier.",
        "reconstruction_hints": {
            "apply_local_income_multiplier": True,
            "personalize_with_local_debt": True,
        },
    }


def execute_remote_classify(req: ClassifyRequest) -> dict:
    """Statistical/ML-style feature classification on structural metadata (never raw values)."""
    predictions = []
    for item in req.fields:
        key_lower = item.field_key.lower()
        score = 0.25
        predicted_level = "INTERNAL"
        reason = "Statistical metadata indicates low-risk structural attribute."

        if item.entropy_score > 3.6 and item.has_special_chars:
            score = 0.82
            predicted_level = "SENSITIVE"
            reason = "High Shannon entropy with special characters resembles contact or token identifier."
        elif item.has_digits and item.value_type == "string" and item.entropy_score > 2.8:
            score = 0.78
            predicted_level = "HIGHLY_SENSITIVE"
            reason = "Numeric string with moderate-high entropy resembles government or account identifier."
        elif "age" in key_lower or "location" in key_lower or "city" in key_lower:
            score = 0.71
            predicted_level = "PERSONAL"
            reason = "Demographic metadata feature correlates with quasi-identifier risk."
        elif item.value_type == "number":
            score = 0.64
            predicted_level = "SENSITIVE"
            reason = "Numeric attribute in financial/health context may reveal quantitative profile."

        predictions.append(
            {
                "field_key": item.field_key,
                "predicted_level": predicted_level,
                "confidence": round(score, 2),
                "model": "statistical-entropy-heuristic-v1",
                "reason": reason,
            }
        )
    return {"predictions": predictions}
