# Commission Quote App

A small full-stack app for generating loan **Commission Quotes**. Staff enter loan details, our backend calls a third-party vendor Commission Quote API (mocked here, since the real one isn't available yet) and the UI shows the result.

```
Browser (React)  ──/api/quotes──▶  Backend API (Express)  ──api-key header──▶  Mock Vendor API (Express)
   apps/web                           apps/api                                   apps/mock-vendor-api
```

## Tech stack

TypeScript everywhere. React + Vite (UI), Express + Zod (backend and mock), Vitest + Testing Library + Supertest (tests). npm workspaces monorepo.

## Prerequisites

- Node.js 22 or newer and npm. Check your active version with `node -v` before starting. The API startup commands use Node's `--env-file` flag, which Node 18 does not support.

## Run it

```bash
npm ci
cp .env.example .env     # defaults work out of the box
npm run dev              # starts all three services
```

Open the Local URL printed by Vite, usually **http://localhost:5173**. If that port is busy, Vite prints the next available port.

Click **Load sample loan** to fill in **250000 AUD**, **360 months**, and **Medium**. Click **Generate Quote** to request a **3.50%** commission rate and **8,750.00 AUD** in total commission. Use **Copy quote summary** to copy the result and its loan details.

| Service         | URL                    |
| --------------- | ---------------------- |
| Web UI          | http://localhost:5173  |
| Backend API     | http://localhost:4000  |
| Mock vendor API | http://localhost:4001  |

To run a service on its own: `npm run dev:web`, `npm run dev:api`, `npm run dev:vendor`.

### Seeing failure states in the UI

The mock fails randomly (`VENDOR_FAILURE_RATE`, default 25%). The backend retries transient failures, so users rarely see them. To force errors, set `VENDOR_FAILURE_RATE=1` in `.env` and restart; set `VENDOR_MAX_RETRIES=0` to see them without retry delay. To see a timeout, raise `VENDOR_MIN_LATENCY_MS` above `VENDOR_TIMEOUT_MS`.

## Run the tests

```bash
npm test             # all workspaces
npm run typecheck    # TypeScript across all workspaces
```

## Run the reviewer demo

After `npm ci`, run `npm run demo`. No `.env` file or running services are required. The demo starts the backend and mock vendor on temporary loopback ports and makes real HTTP requests to check four scenarios:

| Scenario | Expected result |
| --- | --- |
| Call the mock vendor without an API key | HTTP 401 |
| Quote 250,000 AUD over 360 months at medium risk | HTTP 200, 3.50%, 8,750.00 AUD |
| Force a vendor outage | HTTP 503 |
| Make the vendor exceed the backend timeout | HTTP 504 |

The demo disables retries so each failure is visible immediately. Each scenario prints a pass result, and an unexpected response causes a nonzero exit. The normal development server still uses its configured latency, failure rate, and retries.

## API contract (vendor)

`POST /v1/commission-quotes` — requires header `api-key`.

Request: `{ "loanAmount": number, "loanTermInMonths": integer, "riskBand": "LOW" | "MEDIUM" | "HIGH" }`
Response: `{ "quoteId": string, "commissionRate": number, "totalCommission": number }`

Errors: `401` missing/invalid key, `400` invalid payload, `503` simulated random outage.

Mock pricing rule (for realism only): base rate LOW 1% / MEDIUM 2% / HIGH 3.5%, plus 0.05% per full year of term.

## Design decisions

- **The browser never talks to the vendor.** The api-key lives only in the backend's environment (`.env`, git-ignored). The UI calls our own `/api/quotes`, so the secret can't leak to clients. In dev, Vite proxies `/api` to the backend (no CORS needed); the backend also restricts CORS to `WEB_ORIGIN`.
- **Separation of concerns.** `vendorClient.ts` is the only code that knows the vendor's HTTP contract. `app.ts` handles HTTP and error mapping. `quote.ts` holds schemas. The vendor client is injected into the app, which makes both easy to test.
- **Validation at every boundary.** The UI validates for fast feedback; the backend re-validates (never trust the client); the backend also validates the *vendor's response* with Zod rather than trusting it.
- **Resilience.** Vendor calls have a timeout (`AbortController`), and transient failures (timeout, 5xx, network) are retried with exponential backoff. Auth and validation errors are never retried. Retrying is safe here because requesting a quote has no side effects.
- **Safe errors.** Vendor failures are mapped to user-friendly messages with appropriate status codes (503 unavailable, 504 timeout, 502 for our own misconfiguration or a bad vendor response). Upstream details and the key are logged/handled server-side only, never returned.
- **Mock vendor security.** Requires `api-key` on all `/v1` routes, compared with `crypto.timingSafeEqual`. Authentication runs *before* the random-failure simulation so unauthenticated callers learn nothing.
- **Accessibility.** Labelled inputs, `aria-invalid`/`aria-describedby` on errors, `role="alert"` for failures, `role="status"` while loading, and a responsive layout.

## What I would improve with more time

- Rate limiting and request logging with correlation IDs on the backend; structured logging instead of `console`.
- A circuit breaker around the vendor, plus an idempotency key if the real API ever creates billable resources.
- Secrets from a secret manager (AWS Secrets Manager / Azure Key Vault) instead of `.env`, and key rotation support.
- Authentication/authorisation for staff users on `/api/quotes`.
- Contract tests against the vendor's real OpenAPI spec once published; Playwright end-to-end tests.
- Dockerfile and docker-compose, plus a CI pipeline (typecheck, tests, audit).
- Persisting generated quotes and an audit trail; currency/locale configuration (currently formatted as AUD).

## AI usage

Claude helped scaffold the monorepo, mock vendor, backend client, React UI, and initial tests. OpenAI Codex reviewed the implementation, updated vendor timeout and redirect handling, moved mock authentication ahead of request parsing, redesigned the quote form and summary, added regression coverage, and built the reviewer demo.
