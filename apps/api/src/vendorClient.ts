import { quoteResultSchema, type QuoteInput, type QuoteResult } from "./quote.js";

export type VendorErrorKind = "timeout" | "unavailable" | "auth" | "rejected" | "bad_response";

/** Error raised by the vendor integration. `kind` lets the HTTP layer map it without leaking details. */
export class VendorError extends Error {
  constructor(
    public readonly kind: VendorErrorKind,
    message: string,
    public readonly upstreamStatus?: number,
  ) {
    super(message);
    this.name = "VendorError";
  }
}

export interface VendorClientOptions {
  baseUrl: string;
  apiKey: string;
  timeoutMs: number;
  maxRetries: number;
  /** Injectable for tests. */
  fetchImpl?: typeof fetch;
  /** Injectable for tests so retries don't slow the suite. */
  sleep?: (ms: number) => Promise<void>;
}

const defaultSleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export interface QuoteClient {
  requestQuote(input: QuoteInput): Promise<QuoteResult>;
}

export function createVendorClient(opts: VendorClientOptions): QuoteClient {
  const doFetch = opts.fetchImpl ?? fetch;
  const sleep = opts.sleep ?? defaultSleep;

  async function attempt(input: QuoteInput): Promise<QuoteResult> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), opts.timeoutMs);
    try {
      const res = await doFetch(`${opts.baseUrl}/v1/commission-quotes`, {
        method: "POST",
        headers: { "content-type": "application/json", "api-key": opts.apiKey },
        body: JSON.stringify(input),
        signal: controller.signal,
        redirect: "manual",
      });

      if (!res.ok) await res.body?.cancel();

      if (res.status === 401 || res.status === 403) {
        throw new VendorError("auth", "Vendor rejected our credentials", res.status);
      }
      if (res.status >= 500) {
        throw new VendorError("unavailable", "Vendor is unavailable", res.status);
      }
      if (!res.ok) {
        throw new VendorError("rejected", "Vendor rejected the request", res.status);
      }

      let body: unknown;
      try {
        body = await res.json();
      } catch (err) {
        if (!(err instanceof SyntaxError)) throw err;
        throw new VendorError("bad_response", "Vendor returned invalid JSON");
      }
      const parsed = quoteResultSchema.safeParse(body);
      if (!parsed.success) throw new VendorError("bad_response", "Vendor returned an invalid payload");
      return parsed.data;
    } catch (err) {
      if (err instanceof VendorError) throw err;
      if (controller.signal.aborted) throw new VendorError("timeout", "Vendor request timed out");
      throw new VendorError("unavailable", "Could not reach vendor"); // network error
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    /**
     * Retries only transient failures (timeouts, 5xx, network) with exponential backoff.
     * Safe because a quote calculation has no side effects. Auth/validation errors are never retried.
     */
    async requestQuote(input) {
      let lastError: VendorError | undefined;
      for (let i = 0; i <= opts.maxRetries; i++) {
        try {
          return await attempt(input);
        } catch (err) {
          lastError = err as VendorError;
          const transient = lastError.kind === "timeout" || lastError.kind === "unavailable";
          if (!transient || i === opts.maxRetries) break;
          await sleep(100 * 2 ** i);
        }
      }
      throw lastError!;
    },
  };
}
