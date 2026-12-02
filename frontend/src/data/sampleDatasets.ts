export interface SampleProfile {
  id: string;
  label: string;
  description: string;
  data: Record<string, unknown>;
}

export const SAMPLE_PROFILES: SampleProfile[] = [
  {
    id: "profile_balanced",
    label: "Aarav Mehta (Balanced Urban Professional)",
    description: "Fictional software engineer with moderate expenses and manageable debt.",
    data: {
      name: "Aarav Mehta",
      email: "aarav.mehta.demo@example.test",
      phone_number: "+1-555-0148",
      address: "742 Evergreen Terrace, Apt 4B",
      location: "Austin, TX",
      age: 31,
      ssn: "000-12-3456",
      monthly_income: 7200,
      monthly_expenses: 4100,
      existing_debt: 14500,
      liquid_savings: 18000,
      risk_appetite: "moderate",
      health_note: "No chronic conditions reported",
    },
  },
  {
    id: "profile_strained",
    label: "Elena Rostova (High Debt-to-Income)",
    description: "Fictional early-career designer facing elevated debt and tight cashflow.",
    data: {
      name: "Elena Rostova",
      email: "elena.rostova.demo@example.test",
      phone_number: "+1-555-0192",
      address: "221B Baker St, Unit 9",
      location: "New York, NY",
      age: 26,
      national_id: "ID-9988-7766",
      monthly_income: 4400,
      monthly_expenses: 3950,
      existing_debt: 38000,
      liquid_savings: 2200,
      risk_appetite: "conservative",
    },
  },
  {
    id: "profile_high_resilience",
    label: "Marcus Vance (Strong Savings & Low Debt)",
    description: "Fictional senior architect with high savings rate and minimal liabilities.",
    data: {
      name: "Marcus Vance",
      email: "marcus.vance.demo@example.test",
      phone_number: "+1-555-0117",
      address: "1600 Amphitheatre Pkwy",
      location: "San Francisco, CA",
      age: 42,
      monthly_income: 13500,
      monthly_expenses: 5600,
      existing_debt: 4000,
      liquid_savings: 68000,
      risk_appetite: "growth",
    },
  },
];
