import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createApp } from "./app.js";
import { VendorError, type QuoteClient } from "./vendorClient.js";

const valid = { loanAmount: 5000, loanTermInMonths: 24, riskBand: "HIGH" };
const quote = { quoteId: "abc", commissionRate: 0.036, totalCommission: 180 };

const build = (requestQuote: QuoteClient["requestQuote"]) =>
  createApp({ quoteClient: { requestQuote }, webOrigin: "http://localhost:5173" });

describe("POST /api/quotes", () => {
  it("returns the quote on success", async () => {
    const res = await request(build(async () => quote)).post("/api/quotes").send(valid);
    expect(res.status).toBe(200);
    expect(res.body).toEqual(quote);
  });

  it.each([
    ["negative amount", { ...valid, loanAmount: -1 }],
    ["zero amount", { ...valid, loanAmount: 0 }],
    ["string amount", { ...valid, loanAmount: "100" }],
    ["fractional term", { ...valid, loanTermInMonths: 12.5 }],
    ["zero term", { ...valid, loanTermInMonths: 0 }],
    ["unknown risk band", { ...valid, riskBand: "EXTREME" }],
    ["missing fields", {}],
  ])("returns 400 and never calls the vendor for %s", async (_name, body) => {
    const spy = vi.fn();
    const res = await request(build(spy)).post("/api/quotes").send(body);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("validation_error");
    expect(spy).not.toHaveBeenCalled();
  });

  it("returns 400 for malformed JSON", async () => {
    const res = await request(build(async () => quote))
      .post("/api/quotes").set("content-type", "application/json").send("{oops");
    expect(res.status).toBe(400);
  });

  it.each([
    ["timeout", 504],
    ["unavailable", 503],
    ["auth", 502],
    ["bad_response", 502],
  ] as const)("maps vendor %s to HTTP %i without leaking internals", async (kind, status) => {
    const res = await request(build(async () => { throw new VendorError(kind, "secret internal detail", 401); }))
      .post("/api/quotes").send(valid);
    expect(res.status).toBe(status);
    expect(JSON.stringify(res.body)).not.toContain("secret internal detail");
  });
});
