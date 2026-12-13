import type { QuoteRequest } from "./validation";

export interface Quote {
  quoteId: string;
  commissionRate: number;
  totalCommission: number;
}

/** Error with a message that is safe to show the user. */
export class QuoteApiError extends Error {
  constructor(message: string, public readonly retryable: boolean) {
    super(message);
    this.name = "QuoteApiError";
  }
}

const REQUEST_TIMEOUT_MS = 15_000; // > backend's vendor timeout * retries, so the server answers first

export async function createQuote(request: QuoteRequest, fetchImpl: typeof fetch = fetch): Promise<Quote> {
  let res: Response;
  try {
    res = await fetchImpl("/api/quotes", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch {
    throw new QuoteApiError("Couldn't reach the server. Check your connection and try again.", true);
  }

  if (res.ok) return (await res.json()) as Quote;

  const body = await res.json().catch(() => null);
  const message: string | undefined = body?.error?.message;
  const retryable = res.status >= 500;
  throw new QuoteApiError(message ?? "Something went wrong. Please try again.", retryable);
}
