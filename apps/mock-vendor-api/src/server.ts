import { createMockVendorApp } from "./app.js";

const apiKey = process.env.VENDOR_API_KEY;
if (!apiKey) {
  console.error("VENDOR_API_KEY is required (see .env.example)");
  process.exit(1);
}

const min = Number(process.env.VENDOR_MIN_LATENCY_MS ?? 100);
const max = Number(process.env.VENDOR_MAX_LATENCY_MS ?? 600);
const port = Number(process.env.VENDOR_PORT ?? 4001);

const app = createMockVendorApp({
  apiKey,
  failureRate: Number(process.env.VENDOR_FAILURE_RATE ?? 0.25),
  latencyMs: () => min + Math.random() * Math.max(0, max - min),
});

app.listen(port, () => console.log(`Mock vendor API listening on http://localhost:${port}`));
