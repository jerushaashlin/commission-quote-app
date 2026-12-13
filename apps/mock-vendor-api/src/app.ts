import { randomUUID, timingSafeEqual } from "node:crypto";
import express, { type NextFunction, type Request, type Response } from "express";
import { z } from "zod";

/** Agreed vendor contract: request payload. */
export const quoteRequestSchema = z.object({
  loanAmount: z.number().positive().max(100_000_000),
  loanTermInMonths: z.number().int().min(1).max(600),
  riskBand: z.enum(["LOW", "MEDIUM", "HIGH"]),
});

/** Agreed vendor contract: response payload. */
export interface QuoteResponse {
  quoteId: string;
  commissionRate: number;
  totalCommission: number;
}

export interface MockVendorOptions {
  apiKey: string;
  /** Probability (0..1) of a simulated random outage. */
  failureRate: number;
  /** Injected for deterministic tests. */
  random?: () => number;
  /** Artificial latency; returns ms to wait. */
  latencyMs?: () => number;
}

const BASE_RATE: Record<"LOW" | "MEDIUM" | "HIGH", number> = {
  LOW: 0.01,
  MEDIUM: 0.02,
  HIGH: 0.035,
};

/** Pure pricing rule: base rate by risk band, +0.05% per full year of term. */
export function calculateQuote(
  input: z.infer<typeof quoteRequestSchema>,
): Omit<QuoteResponse, "quoteId"> {
  const rate = BASE_RATE[input.riskBand] + 0.0005 * Math.floor(input.loanTermInMonths / 12);
  const commissionRate = Number(rate.toFixed(4));
  const totalCommission = Math.round(input.loanAmount * commissionRate * 100) / 100;
  return { commissionRate, totalCommission };
}

function keyMatches(provided: string | undefined, expected: string): boolean {
  if (!provided) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  // timingSafeEqual requires equal lengths; unequal length is a mismatch anyway.
  return a.length === b.length && timingSafeEqual(a, b);
}

export function createMockVendorApp(options: MockVendorOptions) {
  const random = options.random ?? Math.random;
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "10kb" }));

  app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  // Authentication: every /v1 route requires a valid api-key header.
  app.use("/v1", (req: Request, res: Response, next: NextFunction) => {
    if (!keyMatches(req.header("api-key"), options.apiKey)) {
      res.status(401).json({ error: "unauthorized", message: "Missing or invalid api-key header" });
      return;
    }
    next();
  });

  app.post("/v1/commission-quotes", async (req: Request, res: Response) => {
    const wait = options.latencyMs?.() ?? 0;
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));

    // Simulation: occasional random upstream failure.
    if (random() < options.failureRate) {
      res.status(503).json({ error: "service_unavailable", message: "Simulated vendor outage" });
      return;
    }

    const parsed = quoteRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: "invalid_request",
        details: parsed.error.issues.map((i) => ({ field: i.path.join("."), message: i.message })),
      });
      return;
    }

    const quote: QuoteResponse = { quoteId: randomUUID(), ...calculateQuote(parsed.data) };
    res.status(200).json(quote);
  });

  // Malformed JSON and other errors -> consistent JSON error body.
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const status = (err as { status?: number })?.status === 400 ? 400 : 500;
    res.status(status).json({ error: status === 400 ? "invalid_request" : "internal_error" });
  });

  return app;
}
