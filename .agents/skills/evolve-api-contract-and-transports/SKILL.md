---
name: evolve-api-contract-and-transports
description: Safely update v1 REST API Zod v4 schemas in src/contracts/activityApi.contract.ts and extend ActivityApiClient across both NativeFetchTransport and PlaywrightApiTransport without breaking lazy loading.
---

# Skill: Evolve API Contracts & Dual HTTP Transports

Use this skill whenever changing request parameters, HTTP status contracts, Zod v4 response schemas, or HTTP client transport behavior.

## 1. Updating Zod v4 Schemas (`src/contracts/activityApi.contract.ts`)

- **Zod v4 Note:** This project uses `zod` v4 (`^4.6.7`). Inside `.superRefine((val, ctx) => ...)`, emit custom issues with `ctx.addIssue({ code: 'custom', path: [...], message: '...' })`.
- **Adding a Canonical Activity (e.g., expanding beyond 4 activities):**
  1. Update `CANONICAL_ACTIVITIES`.
  2. Update `RankedActivityItemSchema.shape.rank` upper bound (`.max(CANONICAL_ACTIVITIES.length)`) and `DailyActivityRankingSchema` `.length(CANONICAL_ACTIVITIES.length)`.
  3. Update any step assertion in `src/support/steps/ranking.steps.ts` that checks `[1, 2, 3, 4]` so it derives expected ranks dynamically from `CANONICAL_ACTIVITIES.length`.
- **Adding New Error Codes:**
  - Add the code literal to `ApiErrorCodeSchema` and document its HTTP status and `retryable` boolean in `README.md`.

## 2. Maintaining Dual-Transport Parity (`src/clients/`)

`ActivityApiClient` (`src/clients/activityApiClient.ts`) must never call `fetch` or `@playwright/test` directly—it builds the target `URL` and delegates to `this.transport`.

When adding new HTTP capabilities (headers, query params, or methods):
1. **`src/clients/transports/httpTransport.ts`**: Update `ApiCallResult` or `HttpTransport` method signatures first.
2. **`src/clients/transports/fetchTransport.ts` (`NativeFetchTransport`)**:
   - Implement using built-in Node `fetch` + `AbortController` timeout.
   - Normalize all response header keys to lowercase.
   - Catch network/abort errors without throwing—return `{ reachable: false, timedOut, status: null, transportError }`.
3. **`src/clients/transports/playwrightTransport.ts` (`PlaywrightApiTransport`)**:
   - Implement using `APIRequestContext` from `request.newContext()` with `failOnStatusCode: false` and `timeout: timeoutMs`.
   - Normalize `response.headers()` keys to lowercase and return the identical `ApiCallResult` shape on both HTTP responses and connection/timeout errors.
   - Ensure `dispose()` awaits and disposes `this.contextPromise` idempotently.
4. **Preserve Zero-Footprint Lazy Loading:**
   - Keep `import type { PlaywrightApiTransport as PlaywrightApiTransportType }` as a **type-only import** in `activityApiClient.ts`, and load the runtime class via `require('./transports/playwrightTransport')` inside `if (mode === 'playwright')`.

## 3. Cross-Platform Profile Configuration (`cucumber.js` & `src/config/env.ts`)

- Never use Unix-only `HTTP_TRANSPORT=playwright cucumber-js` syntax inside `package.json` scripts (breaks Windows CMD/PowerShell).
- Always pass transport mode via `cucumber.js` `worldParameters: { httpTransport: 'fetch' | 'playwright' }`, letting `process.env.HTTP_TRANSPORT` act as an optional runtime override in `src/support/world.ts`.

## 4. Verification Gate

```bash
npm run typecheck
npm run dry-run
npm run test:fetch
npm run test:playwright
```
