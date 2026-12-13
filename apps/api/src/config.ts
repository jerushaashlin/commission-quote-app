export interface Config {
  port: number;
  webOrigin: string;
  vendor: {
    baseUrl: string;
    apiKey: string;
    timeoutMs: number;
    maxRetries: number;
  };
}

/** Reads and validates configuration once at startup; fails fast if the secret is missing. */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const apiKey = env.VENDOR_API_KEY;
  if (!apiKey) throw new Error("VENDOR_API_KEY is required (see .env.example)");
  return {
    port: Number(env.API_PORT ?? 4000),
    webOrigin: env.WEB_ORIGIN ?? "http://localhost:5173",
    vendor: {
      baseUrl: env.VENDOR_BASE_URL ?? "http://localhost:4001",
      apiKey,
      timeoutMs: Number(env.VENDOR_TIMEOUT_MS ?? 3000),
      maxRetries: Number(env.VENDOR_MAX_RETRIES ?? 2),
    },
  };
}
