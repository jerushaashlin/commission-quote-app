import assert from "node:assert/strict";
import { once } from "node:events";
import type { Server } from "node:http";
import { createMockVendorApp } from "../../mock-vendor-api/src/app.js";
import { createApp } from "./app.js";
import { quoteResultSchema } from "./quote.js";
import { createVendorClient } from "./vendorClient.js";

const host = "127.0.0.1";
const apiKey = "local-demo-only";
const sampleLoan = { loanAmount: 250_000, loanTermInMonths: 360, riskBand: "MEDIUM" };

async function serverUrl(server: Server) {
  await once(server, "listening");
  const address = server.address();
  assert(address && typeof address !== "string");
  return `http://${host}:${address.port}`;
}

function closeServer(server: Server) {
  return new Promise<void>((resolve, reject) => {
    server.close((err) => err ? reject(err) : resolve());
    server.closeAllConnections();
  });
}

function postLoan(url: string) {
  return fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(sampleLoan),
    signal: AbortSignal.timeout(5_000),
  });
}

async function runDemo() {
  let forceOutage = false;
  let latencyMs = 0;

  const vendor = createMockVendorApp({
    apiKey,
    failureRate: 0.25,
    random: () => forceOutage ? 0 : 0.99,
    latencyMs: () => latencyMs,
  }).listen(0, host);

  try {
    const baseUrl = await serverUrl(vendor);
    const api = createApp({
      quoteClient: createVendorClient({ baseUrl, apiKey, timeoutMs: 500, maxRetries: 0 }),
      webOrigin: "http://localhost:5173",
    }).listen(0, host);

    try {
      const quotesUrl = `${await serverUrl(api)}/api/quotes`;
      const unauthorized = await postLoan(`${baseUrl}/v1/commission-quotes`);
      assert.equal(unauthorized.status, 401, "Vendor must require an API key");
      await unauthorized.body?.cancel();
      console.log("PASS  Missing vendor API key → HTTP 401");

      const success = await postLoan(quotesUrl);
      assert.equal(success.status, 200, "Valid loan must produce a quote");
      const quote = quoteResultSchema.parse(await success.json());
      assert.equal(quote.commissionRate, 0.035);
      assert.equal(quote.totalCommission, 8750);
      console.log("PASS  Sample loan → HTTP 200 · 3.50% · AUD 8,750.00");

      forceOutage = true;
      const outage = await postLoan(quotesUrl);
      assert.equal(outage.status, 503, "Vendor outage must surface as unavailable");
      assert.equal((await outage.json()).error.code, "vendor_unavailable");
      console.log("PASS  Vendor outage → HTTP 503");

      forceOutage = false;
      latencyMs = 1_000;
      const timeout = await postLoan(quotesUrl);
      assert.equal(timeout.status, 504, "Slow vendor must surface as a timeout");
      assert.equal((await timeout.json()).error.code, "vendor_timeout");
      console.log("PASS  Vendor timeout → HTTP 504");
    } finally {
      await closeServer(api);
    }
  } finally {
    await closeServer(vendor);
  }
}

runDemo().catch((err) => {
  console.error("Demo failed:", err);
  process.exitCode = 1;
});
