import cors from "cors";
import express, { type NextFunction, type Request, type Response } from "express";
import helmet from "helmet";
import { quoteInputSchema } from "./quote.js";
import { VendorError, type QuoteClient } from "./vendorClient.js";

export interface AppDeps {
  quoteClient: QuoteClient;
  webOrigin: string;
}

/** Maps integration failures to safe, user-facing HTTP responses. Upstream details are never exposed. */
function toHttpError(err: VendorError): { status: number; code: string; message: string } {
  switch (err.kind) {
    case "timeout":
      return { status: 504, code: "vendor_timeout", message: "The quote service took too long to respond. Please try again." };
    case "unavailable":
      return { status: 503, code: "vendor_unavailable", message: "The quote service is temporarily unavailable. Please try again." };
    case "auth": // our misconfiguration, not the user's problem
    case "bad_response":
    case "rejected":
      return { status: 502, code: "vendor_error", message: "We couldn't generate a quote right now. Please contact support if this persists." };
  }
}

export function createApp({ quoteClient, webOrigin }: AppDeps) {
  const app = express();
  app.disable("x-powered-by");
  app.use(helmet());
  app.use(cors({ origin: webOrigin, methods: ["POST", "GET"] }));
  app.use(express.json({ limit: "10kb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.post("/api/quotes", async (req: Request, res: Response, next: NextFunction) => {
    const parsed = quoteInputSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: { code: "validation_error", message: "Invalid loan details", fields: parsed.error.issues.map((i) => ({ field: i.path.join("."), message: i.message })) },
      });
      return;
    }

    try {
      res.status(200).json(await quoteClient.requestQuote(parsed.data));
    } catch (err) {
      if (err instanceof VendorError) {
        // Log the detail server-side only.
        console.error(`[vendor] ${err.kind} (upstream status: ${err.upstreamStatus ?? "n/a"})`);
        const { status, code, message } = toHttpError(err);
        res.status(status).json({ error: { code, message } });
        return;
      }
      next(err);
    }
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const malformed = (err as { type?: string })?.type === "entity.parse.failed";
    res.status(malformed ? 400 : 500).json({
      error: { code: malformed ? "malformed_json" : "internal_error", message: malformed ? "Malformed JSON body" : "Unexpected error" },
    });
  });

  return app;
}
