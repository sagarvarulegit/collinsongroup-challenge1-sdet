---
name: verify-sut-red-to-green
description: Wire a live System Under Test (Activity Ranking API on port 3000) to the in-process Open-Meteo simulator on port 4010, run the full 33-scenario suite across both Native Fetch and Playwright engines, and diagnose contract or spy failures.
---

# Skill: Verify a Candidate SUT (Red-to-Green Execution & Triage)

Use this skill when validating a running Activity Ranking API backend against this BDD test suite.

## 1. Wire the SUT to the BDD Open-Meteo Simulator (`:4010`)

Start the candidate SUT on `http://127.0.0.1:3000` (or override `SUT_BASE_URL` in `.env`) with its upstream Open-Meteo URLs pointed at `http://127.0.0.1:4010`:

```bash
PORT=3000 \
OPEN_METEO_GEOCODING_BASE_URL=http://127.0.0.1:4010 \
OPEN_METEO_FORECAST_BASE_URL=http://127.0.0.1:4010 \
OPEN_METEO_MARINE_BASE_URL=http://127.0.0.1:4010 \
UPSTREAM_TIMEOUT_MS=1500 \
node path/to/sut-server.js
```

> **Lifecycle Note:** The SUT does not need `:4010` running before it boots—Cucumber's `BeforeAll` hook starts `OpenMeteoMockServer` on `127.0.0.1:4010` before the first scenario executes and resets recorded calls and faults in `Before` prior to every scenario.

## 2. Run Progressive Validation Across Both HTTP Transports

Execute suites from fastest feedback to full dual-engine regression:

```bash
# Step 1: Critical-path smoke check (6 scenarios)
npm run test:smoke
npm run test:playwright:smoke

# Step 2: Feature-by-feature isolation when debugging failures
npm run test:location     # 10 scenarios — GET /api/v1/locations
npm run test:ranking      #  8 scenarios — GET /api/v1/activities/rankings
npm run test:resilience   # 15 scenarios — 300/400/404/502/503/504 & call spying

# Step 3: Full 33-scenario sign-off on BOTH solutions
npm run test:fetch
npm run test:playwright
```

## 3. Triage Failures Using Attached Diagnostic Snapshots

Whenever a scenario fails, `src/support/hooks.ts` attaches an `application/json` diagnostic snapshot to `reports/cucumber-report.json` and `reports/cucumber-report.html` containing:
- `httpTransport`: Which client adapter executed the call (`fetch` vs. `playwright`).
- `upstreamSimulator.summary`: Active weather profile, city overrides, injected fault mode, and upstream request count.
- `upstreamSimulator.recordedUpstreamRequests`: Exact `/v1/search`, `/v1/get`, `/v1/forecast`, and `/v1/marine` requests the SUT sent to `:4010`.
- `attemptedApiCall`: Method, URL, HTTP status, latency `durationMs`, and `responsePreview`.

### Common SUT Pitfalls Caught by This Suite
1. **Hardcoded / Unwired Forecast (`0` `/v1/forecast` calls):** Caught by `Open-Meteo should have been queried for a 7-day forecast near latitude 41.89 and longitude 12.51`.
2. **Wasted Upstream Quota on Bad Input (`> 0` calls on `400`):** Caught by `no upstream requests should have been sent to Open-Meteo` on blank, 1-char, `limit=0/500`, or malformed `locationId` inputs.
3. **Clear-Sky Desert Heatwave Trap (`Dubai` `42.5°C`):** Ranking `Outdoor Sightseeing` `#1` solely because WMO code is `0` and rain is `0mm`—SUT must apply thermal comfort bounds (`> 38°C` unsafe outdoors -> `Indoor Sightseeing` `#1`).
4. **Open-Meteo `null` Daily Arrays:** Throwing an unhandled `500` instead of returning `502 UPSTREAM_DATA_INVALID` (`retryable: true`).
5. **Leaking Upstream Hostnames in Error Messages:** Including `127.0.0.1:4010` or `open-meteo.com` inside `error.message` on `503` responses.
