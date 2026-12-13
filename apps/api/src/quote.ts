import { z } from "zod";

/** Input accepted from our own UI. Stricter than the vendor on purpose: fail fast, cheaply. */
export const quoteInputSchema = z.object({
  loanAmount: z
    .number({ invalid_type_error: "Loan amount must be a number" })
    .positive("Loan amount must be greater than 0")
    .max(100_000_000, "Loan amount must not exceed 100,000,000"),
  loanTermInMonths: z
    .number({ invalid_type_error: "Loan term must be a number" })
    .int("Loan term must be a whole number of months")
    .min(1, "Loan term must be at least 1 month")
    .max(600, "Loan term must not exceed 600 months"),
  riskBand: z.enum(["LOW", "MEDIUM", "HIGH"], {
    errorMap: () => ({ message: "Risk band must be LOW, MEDIUM or HIGH" }),
  }),
});
export type QuoteInput = z.infer<typeof quoteInputSchema>;

/** Vendor response is external data: validate it rather than trusting it. */
export const quoteResultSchema = z.object({
  quoteId: z.string().min(1),
  commissionRate: z.number().nonnegative(),
  totalCommission: z.number().nonnegative(),
});
export type QuoteResult = z.infer<typeof quoteResultSchema>;
