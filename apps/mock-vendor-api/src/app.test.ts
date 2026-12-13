import request from "supertest";
import { describe, expect, it } from "vitest";
import { calculateQuote, createMockVendorApp } from "./app.js";

const KEY = "test-key";
const valid = { loanAmount: 250000, loanTermInMonths: 360, riskBand: "MEDIUM" };

const build = (random = () => 0.99) =>
  createMockVendorApp({ apiKey: KEY, failureRate: 0.25, random });

describe("mock vendor API", () => {
  it("rejects requests without an api-key header", async () => {
    const res = await request(build()).post("/v1/commission-quotes").send(valid);
    expect(res.status).toBe(401);
  });

  it("authenticates before parsing the request body", async () => {
    const res = await request(build())
      .post("/v1/commission-quotes")
      .set("content-type", "application/json")
      .send("{");
    expect(res.status).toBe(401);
  });

  it("rejects requests with a wrong api-key", async () => {
    const res = await request(build()).post("/v1/commission-quotes").set("api-key", "nope").send(valid);
    expect(res.status).toBe(401);
  });

  it("returns a quote matching the contract for a valid request", async () => {
    const res = await request(build()).post("/v1/commission-quotes").set("api-key", KEY).send(valid);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      quoteId: expect.any(String),
      commissionRate: 0.0350, // 2% + 30 years * 0.05%
      totalCommission: 8750,
    });
  });

  it("returns 400 for an invalid payload", async () => {
    const res = await request(build())
      .post("/v1/commission-quotes")
      .set("api-key", KEY)
      .send({ ...valid, riskBand: "EXTREME", loanAmount: -5 });
    expect(res.status).toBe(400);
    expect(res.body.details.length).toBe(2);
  });

  it("randomly fails with 503 according to the failure rate", async () => {
    const res = await request(build(() => 0.1)).post("/v1/commission-quotes").set("api-key", KEY).send(valid);
    expect(res.status).toBe(503);
  });

  it("does not leak authenticated behaviour to unauthenticated callers (auth before failure simulation)", async () => {
    const res = await request(build(() => 0.1)).post("/v1/commission-quotes").send(valid);
    expect(res.status).toBe(401);
  });
});

describe("calculateQuote", () => {
  it("rounds the commission to cents", () => {
    const q = calculateQuote({ loanAmount: 1234.567, loanTermInMonths: 6, riskBand: "LOW" });
    expect(q.commissionRate).toBe(0.01);
    expect(q.totalCommission).toBe(12.35);
  });
});
