import { describe, expect, it, vi } from "vitest";
import { createVendorClient, VendorError } from "./vendorClient.js";

const input = { loanAmount: 1000, loanTermInMonths: 12, riskBand: "LOW" as const };
const okBody = { quoteId: "q1", commissionRate: 0.0105, totalCommission: 10.5 };
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });

const make = (fetchImpl: typeof fetch, maxRetries = 2) =>
  createVendorClient({
    baseUrl: "http://vendor", apiKey: "secret", timeoutMs: 50, maxRetries,
    fetchImpl, sleep: async () => {},
  });

describe("vendor client", () => {
  it("sends the api-key header and returns the parsed quote", async () => {
    const fetchMock = vi.fn().mockResolvedValue(json(200, okBody));
    await expect(make(fetchMock).requestQuote(input)).resolves.toEqual(okBody);
    const [, init] = fetchMock.mock.calls[0];
    expect(init.headers["api-key"]).toBe("secret");
  });

  it("retries transient 503s and then succeeds", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(json(503, {}))
      .mockResolvedValueOnce(json(503, {}))
      .mockResolvedValueOnce(json(200, okBody));
    await expect(make(fetchMock).requestQuote(input)).resolves.toEqual(okBody);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("gives up after maxRetries and surfaces 'unavailable'", async () => {
    const fetchMock = vi.fn().mockResolvedValue(json(503, {}));
    await expect(make(fetchMock).requestQuote(input)).rejects.toMatchObject({ kind: "unavailable" });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("does not retry auth failures", async () => {
    const fetchMock = vi.fn().mockResolvedValue(json(401, {}));
    await expect(make(fetchMock).requestQuote(input)).rejects.toMatchObject({ kind: "auth" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("times out a hung request", async () => {
    const hang = ((_u: string, init: RequestInit) =>
      new Promise((_r, reject) => {
        init.signal!.addEventListener("abort", () => reject(Object.assign(new Error("aborted"), { name: "AbortError" })));
      })) as unknown as typeof fetch;
    await expect(make(hang, 0).requestQuote(input)).rejects.toMatchObject({ kind: "timeout" });
  });

  it("times out while reading the response body", async () => {
    const fetchMock: typeof fetch = async (_url, init) =>
      new Response(new ReadableStream({
        start(stream) {
          const signal = init?.signal;
          signal?.addEventListener("abort", () => stream.error(signal.reason));
        },
      }));
    await expect(make(fetchMock, 0).requestQuote(input)).rejects.toMatchObject({ kind: "timeout" });
  });

  it("does not follow a redirect with the vendor credential", async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.redirect("https://other.example", 307));
    await expect(make(fetchMock).requestQuote(input)).rejects.toMatchObject({ kind: "rejected" });
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ redirect: "manual" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("rejects a malformed vendor payload", async () => {
    const fetchMock = vi.fn().mockResolvedValue(json(200, { quoteId: 5 }));
    await expect(make(fetchMock).requestQuote(input)).rejects.toBeInstanceOf(VendorError);
  });
});
