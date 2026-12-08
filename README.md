<div align="center">

<img src="./assets/banner.svg" alt="Activity Ranking API — Specification-First BDD Test Suite" width="100%" />

<br />

[![TypeScript](https://img.shields.io/badge/TypeScript-5.8_Strict-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](./tsconfig.json)
[![Cucumber.js](https://img.shields.io/badge/Cucumber.js-BDD_Gherkin-23D96C?style=for-the-badge&logo=cucumber&logoColor=white)](./features)
[![Zod](https://img.shields.io/badge/Zod_v4-Contract_Schemas-3E67B1?style=for-the-badge&logo=zod&logoColor=white)](./src/contracts/activityApi.contract.ts)
[![Scenarios](https://img.shields.io/badge/Coverage-33_Scenarios-8B5CF6?style=for-the-badge)](./features)
[![Spec-First](https://img.shields.io/badge/Target_State-Meaningful_Red-EF4444?style=for-the-badge)](#quick-start--expected-red-state)

<p>
  <a href="#quick-start--expected-red-state"><b>Quick Start</b></a> •
  <a href="#architecture--open-meteo-simulation"><b>Architecture</b></a> •
  <a href="#frontend-ux-design-decisions"><b>Frontend UX Decisions</b></a> •
  <a href="#api-contract-specification-v1"><b>API Contract</b></a> •
  <a href="#bdd-coverage--weather-regime-matrix"><b>Coverage Matrix</b></a> •
  <a href="#assumptions-trade-offs--omissions"><b>Trade-offs</b></a>
</p>

</div>

> [!IMPORTANT]
> **Specification-First Suite (Expected Red State by Design):** No System Under Test (SUT) implementation exists yet. Running `npm test` boots a real local **Open-Meteo HTTP Simulator** (`:4010`), fires real HTTP requests against `SUT_BASE_URL` (`http://127.0.0.1:3000`), and fails deterministically at the `Then` contract assertion with pinpoint request, upstream-stub, and schema diagnostics—ready to turn green as endpoints are built.

## Quick Start & Expected Red State

**Prerequisites:** Node.js `>= 18.18.0` (verified across Node 18, 20, and 22+)

```bash
npm install          # Install TypeScript, Cucumber.js, and Zod (zero browser binaries)
npm run typecheck    # Run strict TypeScript compiler checks (tsc --noEmit)
npm run dry-run      # Verify 100% of Gherkin steps bind cleanly with zero undefined steps
npm test             # Execute all 33 BDD scenarios + generate HTML/JSON reports
```

| NPM Script | Scope | Purpose |
| :--- | :--- | :--- |
| `npm test` | All `33` scenarios | Full spec-first suite + `reports/cucumber-report.html` |
| `npm run test:smoke` | `@smoke` (`6` scenarios) | Fast critical-path contract & resilience check |
| `npm run test:location` | `location_search.feature` (`10`) | Typeahead partial search, homonyms, punctuation & diacritics |
| `npm run test:ranking` | `activity_ranking.feature` (`8`) | 7-day weather suitability, heatwave trap & multi-day shifts |
| `npm run test:resilience` | `error_and_resilience.feature` (`15`) | Input boundaries, `300` ambiguity & Open-Meteo `503`/`429`/timeout faults |

<details open>
<summary><b>Sample Diagnostic Failure Output (Absent SUT @ <code>127.0.0.1:3000</code>)</b></summary>

```text
✖ Then the activity ranking response status should be 200
    Error: [SPEC-FIRST RED STATE] Expected HTTP 200 (ActivityRankingResponse),
    but No System Under Test reachable at http://127.0.0.1:3000 (fetch failed (ECONNREFUSED)).
      Attempted Request : GET http://127.0.0.1:3000/api/v1/activities/rankings?city=Chamonix
      Upstream Stub     : Open-Meteo Simulator @ http://127.0.0.1:4010 [overrides={chamonix->alpine-heavy-snow}, healthy]
      Expected Contract : HTTP 200 (ActivityRankingResponse)
```

</details>

> [!TIP]
> Every failed scenario automatically attaches a structured JSON trace (attempted HTTP request, active Open-Meteo simulator state, and recorded upstream calls) to `reports/cucumber-report.html`. Point the suite at a running service anytime via `SUT_BASE_URL=http://127.0.0.1:3000 npm test`.

## Architecture & Open-Meteo Simulation

Calling live `open-meteo.com` endpoints in functional tests makes weather assertions non-deterministic (real forecasts change hourly, so you cannot guarantee alpine snow in July) and prevents testing upstream `503` outages, `429` throttling, or timeouts.

Instead, Cucumber `BeforeAll` hooks launch an **in-process Open-Meteo HTTP Simulator** ([`src/mocks/openMeteoMockServer.ts`](./src/mocks/openMeteoMockServer.ts)) on `http://127.0.0.1:4010` that mirrors Open-Meteo's real endpoints and JSON schemas while allowing each Gherkin `Given` step to load deterministic 7-day weather profiles or inject faults:

```mermaid
flowchart LR
  Runner["Cucumber.js BDD Runner"] --> Steps["TypeScript Step Definitions"]
  Steps --> Zod["Zod v4 Contract Schemas"]
  Steps --> Client["ActivityApiClient"]
  Client -->|"GET /api/v1/locations & /rankings"| SUT["System Under Test (:3000)"]
  SUT -.->|"GET /v1/search & /v1/get"| Geo["Open-Meteo Geocoding Stub (:4010)"]
  SUT -.->|"GET /v1/forecast (7-day WMO)"| Forecast["Open-Meteo Forecast Stub (:4010)"]
  SUT -.->|"GET /v1/marine (wave_height_max)"| Marine["Open-Meteo Marine Stub (:4010)"]
  Steps -->|"Stub Weather Profiles & Faults (503 / 429 / Delay / Nulls)"| Forecast
  Steps -->|"Assert Upstream Call Count"| Geo
```

- **Bidirectional Upstream Call Verification:** The simulator records every incoming HTTP call. Happy-path ranking tests assert that the SUT genuinely queried `/v1/forecast` near the resolved city's coordinates (preventing hardcoded fake responses from passing), while `400 INVALID_QUERY` scenarios assert **zero** wasted requests hit Open-Meteo.
- **Zero-Code SUT Wiring:** When the backend is built, pointing `OPEN_METEO_GEOCODING_BASE_URL`, `OPEN_METEO_FORECAST_BASE_URL`, and `OPEN_METEO_MARINE_BASE_URL` at `http://127.0.0.1:4010` connects it directly to the test harness.

## Frontend UX Design Decisions

Although this challenge tests a backend API rather than a UI, the REST contract was designed backward from how a real travel search & recommendation frontend operates:

```mermaid
sequenceDiagram
  actor User as Traveller
  participant UI as Frontend Search UI
  participant SUT as Activity Ranking API
  participant OM as Open-Meteo Simulator

  User->>UI: Types partial prefix "Lon"
  UI->>SUT: GET /api/v1/locations?q=Lon&limit=5
  SUT->>OM: GET /v1/search?name=Lon&count=5
  OM-->>SUT: London (GB), London (CA), Long Beach (US)
  SUT-->>UI: 200 OK (Disambiguated matches with locationId & displayName)

  User->>UI: Clicks "London, Ontario, Canada" (id=6058560)
  UI->>SUT: GET /api/v1/activities/rankings?locationId=6058560
  SUT->>OM: GET /v1/get?id=6058560 + /v1/forecast + /v1/marine
  OM-->>SUT: 7-day meteorological & wave payload
  SUT-->>UI: 200 OK (Resolved location + 7 days x 4 ranked activities)

  User->>UI: Presses Enter directly on ambiguous "Lon"
  UI->>SUT: GET /api/v1/activities/rankings?city=Lon
  SUT-->>UI: 300 Multiple Choices (AMBIGUOUS_LOCATION + candidate matches)
```

| UX Challenge | API Contract Decision | Why It Matters for the Frontend |
| :--- | :--- | :--- |
| **Debounced Search-as-You-Type** | Dedicated `GET /api/v1/locations` separate from `/api/v1/activities/rankings` | Avoids polymorphic response parsing and prevents firing heavy 7-day forecast calls on every keystroke. |
| **Homonym Cities (`London, GB` vs `London, CA`)** | `LocationMatch` returns `id`, `region`, `countryCode`, `displayName`, and `timezone`; `/rankings` accepts `?locationId=` | Selecting from autocomplete passes an immutable `locationId` so users never get UK weather when picking Ontario, Canada. |
| **Pressing Enter Mid-Typing (`?city=Lon`)** | Returns `HTTP 300 Multiple Choices` with `AMBIGUOUS_LOCATION` and `matches[]` | Prompts *"Did you mean…?"* in the UI instead of silently guessing a city on the wrong continent. |
| **Empty Dropdown vs. Missing Resource** | `/locations?q=Xyzzyville` returns `200 OK` (`matches: []`); `/rankings?city=Atlantis999` returns `404` | Empty search results are normal UI state (`No cities found`), whereas requesting a forecast for an invalid destination is a resource lookup error. |
| **Two UI Views ("Day View" vs "Activity View")** | Every entry carries both daily `rank` (`1..4`) and normalized `suitabilityScore` (`0..100`) + `suitabilityBand` | Powers *"What should I do on Tuesday?"* (`rank 1..4`) **and** *"Which day this week is best for Skiing?"* (cross-day score comparison) with zero client-side re-scoring. |
| **Smart Error Recovery** | Structured `error.code`, sanitized `error.message`, and `error.retryable` boolean | Tells the frontend whether to highlight the input box (`retryable: false` on `400`/`404`) or render a **"Try Again"** button (`retryable: true` on `502`/`503`/`504`). |

## API Contract Specification (`v1`)

All contract invariants—including 7 consecutive calendar dates, uniqueness of the 4 canonical activities per day, and monotonic descending `suitabilityScore` ordering (`rank 1..4`)—are enforced via [`src/contracts/activityApi.contract.ts`](./src/contracts/activityApi.contract.ts).

### 1. `GET /api/v1/locations` — Typeahead Location Discovery

| Query Param | Type | Required | Validation Rules |
| :--- | :--- | :--- | :--- |
| `q` | `string` | Yes | Trimmed length `2..100`. Case-, punctuation-, and diacritic-insensitive (`"sao paulo"` -> `"São Paulo"`, `"St Johns"` -> `"St. John's"`). |
| `limit` | `integer` | No | `1..20` (default `10`). Values `<= 0` or `> 20` fail fast with `400 INVALID_QUERY`. |

<details>
<summary><b>View <code>200 OK</code> Payload — <code>LocationSearchResponse</code></b></summary>

```json
{
  "query": "Lon",
  "matches": [
    {
      "id": 2643743,
      "name": "London",
      "region": "England",
      "country": "United Kingdom",
      "countryCode": "GB",
      "displayName": "London, England, United Kingdom",
      "latitude": 51.50853,
      "longitude": -0.12574,
      "elevation": 25,
      "timezone": "Europe/London"
    },
    {
      "id": 6058560,
      "name": "London",
      "region": "Ontario",
      "country": "Canada",
      "countryCode": "CA",
      "displayName": "London, Ontario, Canada",
      "latitude": 42.98339,
      "longitude": -81.23304,
      "elevation": 251,
      "timezone": "America/Toronto"
    }
  ]
}
```

</details>

### 2. `GET /api/v1/activities/rankings` — 7-Day Activity Suitability Rankings

| Query Param | Type | Required | Validation Rules |
| :--- | :--- | :--- | :--- |
| `city` | `string` | Conditional | Required unless `locationId` is passed. Trimmed length `2..100`. |
| `countryCode` | `string` | No | Optional ISO-3166-1 alpha-2 country filter (`GB`, `CA`, `FR`) when querying by `city`. |
| `locationId` | `integer` | Conditional | Positive integer ID selected from `/api/v1/locations`. Non-numeric or `<= 0` values return `400 INVALID_QUERY`. |

<details open>
<summary><b>View <code>200 OK</code> Payload — <code>ActivityRankingResponse</code></b></summary>

```json
{
  "location": {
    "id": 3027301,
    "name": "Chamonix-Mont-Blanc",
    "region": "Auvergne-Rhône-Alpes",
    "country": "France",
    "countryCode": "FR",
    "displayName": "Chamonix-Mont-Blanc, Auvergne-Rhône-Alpes, France",
    "latitude": 45.92375,
    "longitude": 6.86933,
    "elevation": 1035,
    "timezone": "Europe/Paris"
  },
  "generatedAt": "2026-12-08T10:30:00Z",
  "forecastDays": 7,
  "dailyRankings": [
    {
      "date": "2026-12-09",
      "activities": [
        {
          "date": "2026-12-09",
          "activity": "Skiing",
          "rank": 1,
          "suitabilityScore": 95,
          "suitabilityBand": "EXCELLENT",
          "reasoning": "High snowfall expected (18.5cm) with sub-zero alpine temperatures (-3.5°C)"
        },
        {
          "date": "2026-12-09",
          "activity": "Indoor Sightseeing",
          "rank": 2,
          "suitabilityScore": 76,
          "suitabilityBand": "GOOD",
          "reasoning": "Cold snowy conditions (-3.5°C) make indoor venues a warm alternative"
        },
        {
          "date": "2026-12-09",
          "activity": "Outdoor Sightseeing",
          "rank": 3,
          "suitabilityScore": 20,
          "suitabilityBand": "POOR",
          "reasoning": "Heavy snowfall (18.5cm) and sub-zero temperatures limit outdoor walking"
        },
        {
          "date": "2026-12-09",
          "activity": "Surfing",
          "rank": 4,
          "suitabilityScore": 8,
          "suitabilityBand": "POOR",
          "reasoning": "No coastal surf swell available and freezing air temperatures"
        }
      ]
    }
  ]
}
```

</details>

### 3. Ambiguity & Error Response Matrix

| HTTP Status | Contract Code | `retryable` | Trigger Condition |
| :--- | :--- | :--- | :--- |
| `300 Multiple Choices` | `AMBIGUOUS_LOCATION` | — | Partial `city` query on `/rankings` matches multiple cities with no exact match (`matches[]` returned). |
| `400 Bad Request` | `INVALID_QUERY` | `false` | Blank, whitespace, `< 2` or `> 100` char query, invalid `limit`, or malformed/negative `locationId` (**0 Open-Meteo calls**). |
| `404 Not Found` | `LOCATION_NOT_FOUND` | `false` | Valid `city` or `locationId` on `/rankings` matches no known destination. |
| `502 Bad Gateway` | `UPSTREAM_DATA_INVALID` | `true` | Open-Meteo returns malformed JSON, truncated arrays, or `null` daily weather datapoints. |
| `503 Service Unavailable` | `UPSTREAM_WEATHER_UNAVAILABLE` | `true` | Open-Meteo responds with `5xx`, `429` rate-limiting, or connection failure. |
| `504 Gateway Timeout` | `UPSTREAM_WEATHER_TIMEOUT` | `true` | Open-Meteo exceeds SUT upstream timeout (`<= 2000ms`), responding well inside the `4000ms` client SLA. |

<details>
<summary><b>View <code>300</code> Ambiguity & <code>4xx/5xx</code> Error Envelopes</b></summary>

```json
// HTTP 300 Multiple Choices
{
  "code": "AMBIGUOUS_LOCATION",
  "message": "Multiple locations match 'Lon'. Please select a specific destination.",
  "query": "Lon",
  "matches": [
    { "id": 2643743, "name": "London", "country": "United Kingdom", "countryCode": "GB", "displayName": "London, England, United Kingdom", "latitude": 51.50853, "longitude": -0.12574, "timezone": "Europe/London" },
    { "id": 6058560, "name": "London", "country": "Canada", "countryCode": "CA", "displayName": "London, Ontario, Canada", "latitude": 42.98339, "longitude": -81.23304, "timezone": "America/Toronto" }
  ]
}
```

```json
// HTTP 400 / 404 / 502 / 503 / 504 Error Envelope
{
  "error": {
    "code": "UPSTREAM_WEATHER_UNAVAILABLE",
    "message": "Weather forecast provider is temporarily unavailable. Please try again shortly.",
    "retryable": true
  }
}
```

</details>

## BDD Coverage & Weather Regime Matrix

### Simulated Meteorological Profiles ([`src/mocks/fixtures/weatherFixtures.ts`](./src/mocks/fixtures/weatherFixtures.ts))

| Weather Profile | Simulated Conditions (Open-Meteo WMO + Marine) | Expected `#1` Activity | Defect / Edge Case Caught |
| :--- | :--- | :--- | :--- |
| `alpine-heavy-snow` | WMO `75` (Heavy snow), `18.5cm` snow, `-3.5°C`, inland | **Skiing** (`EXCELLENT`) | Verifies snow depth + sub-zero logic & snowfall reasoning. |
| `coastal-surf-swell` | WMO `1`, `24°C`, `1.8m` coastal swell, `19 km/h` breeze | **Surfing** (`rank 1`), **Skiing** (`POOR`) | Distinguishes true coastal surf swells from warm landlocked cities. |
| `mild-clear-sightseeing` | WMO `0` (Clear sky), `22°C`, `0mm` rain, inland | **Outdoor Sightseeing** (`EXCELLENT`) | Verifies clear-sky + temperature reasoning & upstream `/v1/forecast` call. |
| `severe-storm-washout` | WMO `95` (Thunderstorm), `34mm` rain, `66 km/h` gusts | **Indoor Sightseeing** (`rank 1`) | Ensures severe storms demote all exposed outdoor/water activities to `POOR`. |
| `extreme-desert-heatwave` | WMO `0` (Clear sky), `0mm` rain, **`42.5°C`**, `0.3m` flat sea | **Indoor Sightseeing** (`rank 1`) | **Heatwave Trap:** Catches naive *"clear + dry = Outdoor #1"* logic during unsafe heat. |
| `shifting-7day-front` | Days 1–2 Snow -> Days 3–4 Storm -> Days 5–7 Clear `22°C` | Flips daily (`Skiing` -> `Indoor` -> `Outdoor`) | Validates both within-day rank flips and cross-day score comparisons per activity. |
| `null-corrupted-datapoints` | `null` entries in `daily.weather_code` & `temperature_2m_max` | `HTTP 502` (`UPSTREAM_DATA_INVALID`) | Guards against real-world Open-Meteo `null` model datapoint regressions (`500` NPEs). |

### Feature Suite Breakdown (`33` Scenarios)

| Feature File | Scenarios | Behaviours Pinned Down |
| :--- | :---: | :--- |
| [`features/location_search.feature`](./features/location_search.feature) | `10` | Partial prefix typeahead, `London`/`Paris` homonym IDs, `limit` cap, whitespace, uppercase, diacritics (`Zürich`, `São Paulo`), hyphens/apostrophes (`Stratford-upon-Avon`, `St. John's`, `St Johns`), `0`-match empty list |
| [`features/activity_ranking.feature`](./features/activity_ranking.feature) | `8` | 7 consecutive dates, 4 sorted activities/day, upstream `/v1/forecast` coordinate verification, `locationId` resolution, snow/surf/mild/storm/heatwave rankings, 7-day shifting front |
| [`features/error_and_resilience.feature`](./features/error_and_resilience.feature) | `15` | Blank/whitespace/1-char inputs, out-of-range `limit` (`0`, `-5`, `500`), invalid `locationId` (`invalid-id`, `-42`), zero upstream Open-Meteo calls on bad input, `404` unknown city, `300` ambiguity, `503`/`429`/timeout/`null` resilience & zero stack-trace leakage |

## Repository Layout

```text
collinsongroup-challenge1-sdet/
├── assets/
│   └── banner.svg                      # Vector architecture & telemetry hero banner
├── features/
│   ├── location_search.feature         # Typeahead discovery, disambiguation & input normalization
│   ├── activity_ranking.feature        # 7-day suitability rankings, heatwave trap & multi-day fronts
│   └── error_and_resilience.feature    # Parameter boundaries, 300 ambiguity & Open-Meteo fault injection
├── src/
│   ├── clients/
│   │   └── activityApiClient.ts        # Typed HTTP client with SLA timeout & spec-first red diagnostics
│   ├── config/
│   │   └── env.ts                      # Environment settings (SUT_BASE_URL, simulator port, SLA timeout)
│   ├── contracts/
│   │   └── activityApi.contract.ts     # Zod v4 schemas & cross-field ranking/date invariants
│   ├── mocks/
│   │   ├── openMeteoMockServer.ts      # In-process Open-Meteo Geocoding, Forecast & Marine HTTP simulator
│   │   └── fixtures/                   # Realistic Open-Meteo location catalog & 7-day weather profiles
│   └── support/
│       ├── world.ts                    # Custom Cucumber World with contract & HTTP assertion helpers
│       ├── hooks.ts                    # Simulator lifecycle & JSON failure attachments for HTML reports
│       └── steps/                      # Declarative TypeScript step definitions
├── .env.example
├── cucumber.js
├── package.json
└── tsconfig.json
```

## Assumptions, Trade-offs & Omissions

- **Marine Context for Surfing:** Atmospheric weather alone cannot separate a coastal surf break from a warm, breezy inland city (or flat `0.3m` Gulf water). We assume the SUT pairs Open-Meteo's Forecast API with Open-Meteo's free keyless Marine API (`daily.wave_height_max`) or scores non-coastal coordinates as unsuitable for surfing.
- **Behavioural Invariants Over Arbitrary Score Weights:** Scenarios assert valid score bounds (`0..100`), monotonic daily ranking (`rank 1..4`), suitability bands, relative activity ordering, and weather-grounded `reasoning` keywords rather than brittle magic numbers (`score === 93.4`) before product/engineering calibrate exact weights.
- **Offline Determinism vs. Live Upstream Drift:** Keeping `npm test` 100% local against the in-process HTTP simulator delivers sub-second, zero-flake CI runs. In production, this suite would be complemented by a lightweight scheduled contract check against live `open-meteo.com` to catch upstream schema drift early.
- **Deliberate Omissions from Functional BDD Scope:** Tie-breaker secondary ordering (when two activities share an identical score), HTTP caching headers (`Cache-Control` / `ETag` for high-traffic cities), `Accept-Language` localization, and k6 load testing were intentionally kept outside this functional specification suite.
- **AI-Assisted Engineering Workflow:** AI tooling accelerated Open-Meteo schema research, fixture curation, and TypeScript scaffolding, while API contract boundaries, UX disambiguation flows, non-obvious weather traps (`42.5°C` clear-sky heatwave), and fault-injection assertions were deliberately architected and verified end-to-end against an isolated reference stub to guarantee zero broken step bindings.
