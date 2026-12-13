# Commission Quote App

A small full-stack app for generating loan **Commission Quotes**. Staff enter loan details, our backend calls a third-party vendor Commission Quote API (mocked here, since the real one isn't available yet) and the UI shows the result.

```
Browser (React)  ──/api/quotes──▶  Backend API (Express)  ──api-key header──▶  Mock Vendor API (Express)
   apps/web                           apps/api                                   apps/mock-vendor-api
```

## Tech stack

TypeScript everywhere. React + Vite (UI), Express + Zod (backend and mock), Vitest + Testing Library + Supertest (tests). npm workspaces monorepo.

## Prerequisites

- Node.js 20.6+ (developed on Node 22) and npm

## Run it

```bash
npm install
cp .env.example .env     # defaults work out of the box
npm run dev              # starts all three services
```

Then open **http://localhost:5173**.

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

_Edit this section to reflect how you actually used AI before submitting._

I used Claude to help scaffold this project: the monorepo layout, the initial mock vendor API, the backend vendor client (timeout/retry/error mapping), the React components and the test suites. I reviewed the generated code, ran the tests and an end-to-end smoke test, and I'm able to explain and defend the design decisions listed above and their trade-offs.
