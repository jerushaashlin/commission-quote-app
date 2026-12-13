export const RISK_BANDS = ["LOW", "MEDIUM", "HIGH"] as const;
export type RiskBand = (typeof RISK_BANDS)[number];

export interface FormValues {
  loanAmount: string;
  loanTermInMonths: string;
  riskBand: string;
}

export interface QuoteRequest {
  loanAmount: number;
  loanTermInMonths: number;
  riskBand: RiskBand;
}

export type FieldErrors = Partial<Record<keyof FormValues, string>>;

/** Client-side validation for fast feedback. The server re-validates; this is UX, not security. */
export function validate(values: FormValues): { ok: true; data: QuoteRequest } | { ok: false; errors: FieldErrors } {
  const errors: FieldErrors = {};

  const amount = values.loanAmount.trim() === "" ? NaN : Number(values.loanAmount);
  if (!Number.isFinite(amount)) errors.loanAmount = "Enter a loan amount";
  else if (amount <= 0) errors.loanAmount = "Loan amount must be greater than 0";
  else if (amount > 100_000_000) errors.loanAmount = "Loan amount must not exceed 100,000,000";

  const term = values.loanTermInMonths.trim() === "" ? NaN : Number(values.loanTermInMonths);
  if (!Number.isFinite(term)) errors.loanTermInMonths = "Enter a loan term in months";
  else if (!Number.isInteger(term)) errors.loanTermInMonths = "Loan term must be a whole number of months";
  else if (term < 1 || term > 600) errors.loanTermInMonths = "Loan term must be between 1 and 600 months";

  if (!(RISK_BANDS as readonly string[]).includes(values.riskBand)) errors.riskBand = "Select a risk band";

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, data: { loanAmount: amount, loanTermInMonths: term, riskBand: values.riskBand as RiskBand } };
}
