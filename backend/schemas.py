from typing import Literal, Optional
from pydantic import BaseModel, ConfigDict, Field, field_validator


FORBIDDEN_SENSITIVE_KEYS = {
    "name",
    "full_name",
    "first_name",
    "last_name",
    "email",
    "phone",
    "phone_number",
    "address",
    "street",
    "ssn",
    "national_id",
    "passport",
    "dob",
    "date_of_birth",
    "exact_income",
    "monthly_income",
    "salary",
    "bank_account",
    "credit_card",
    "medical_record",
    "diagnosis",
    "ip_address",
}


class MinimizedFinancialFeatures(BaseModel):
    """Strictly minimized feature vector. Extra/raw PII fields are forbidden."""

    model_config = ConfigDict(extra="forbid")

    pseudonym_id: str = Field(..., min_length=8, max_length=64, pattern=r"^[a-zA-Z0-9_-]+$")
    income_bracket: Literal["low", "lower_middle", "middle", "upper_middle", "high"]
    dti_band: Literal["healthy", "moderate", "elevated", "critical"]
    savings_rate_band: Literal["negative", "low", "adequate", "strong"]
    expense_ratio_band: Literal["lean", "balanced", "stretched", "overspending"]
    age_group: Optional[Literal["18-25", "26-35", "36-50", "51-65", "65+"]] = None
    region_tier: Optional[Literal["tier_1_metro", "tier_2_city", "tier_3_regional", "unknown"]] = "unknown"
    risk_appetite: Optional[Literal["conservative", "moderate", "growth"]] = "moderate"


class ComputeRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    task_id: Literal[
        "hybrid_financial_advisory",
        "remote_cohort_benchmark",
        "remote_credit_resilience",
    ]
    execution_mode: Literal["HYBRID", "REMOTE"]
    features: MinimizedFinancialFeatures
    consent_granted: bool = Field(..., description="Explicit user consent for minimized transmission")

    @field_validator("consent_granted")
    @classmethod
    def require_consent(cls, v: bool) -> bool:
        if not v:
            raise ValueError("Explicit user consent is required for remote computation.")
        return v


class ClassifyFeatureItem(BaseModel):
    model_config = ConfigDict(extra="forbid")

    field_key: str = Field(..., min_length=1, max_length=64)
    value_type: Literal["string", "number", "boolean", "object"]
    entropy_score: float = Field(..., ge=0.0, le=8.0)
    has_digits: bool
    has_special_chars: bool


class ClassifyRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    fields: list[ClassifyFeatureItem] = Field(..., min_length=1, max_length=50)
