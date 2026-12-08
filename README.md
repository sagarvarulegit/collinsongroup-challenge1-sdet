# Activity Ranking API — Specification-First BDD Test Suite

Specification-first BDD acceptance and contract test suite for the **Activity Ranking API (City-Based Weather Forecast Integration)**, built with **Cucumber.js**, **TypeScript**, and **Zod**.

Because no System Under Test (SUT) exists yet, this suite acts as an **executable specification**. Running `npm test` executes real HTTP requests against `SUT_BASE_URL` (default `http://127.0.0.1:3000`) backed by an **in-process Open-Meteo HTTP Simulator** (`http://127.0.0.1:4010`), failing in a deterministic, diagnostic **spec-first red state** that pins down the intended API contract, domain ranking rules, and resilience behaviour before a single line of production code is written.

---

## 1. Approach & Frontend UX Design Rationale

Although we are testing a REST API rather than a UI, the API contract was designed backward from how a real travel/loyalty frontend behaves:

1. **Separating Typeahead Discovery from 7-Day Forecast Ranking**
   - A search bar fires debounced partial queries on every keystroke (`"Lon"`, `"Par"`, `"  chamonix  "`). Overloading a single endpoint to return *either* candidate locations *or* a 7-day forecast forces polymorphic UI parsing and wastes upstream weather calls while the user is still typing.
   - Instead, the contract defines two focused endpoints:
     - `GET /api/v1/locations?q={query}&limit={limit}` for fast partial/full city autocomplete using Open-Meteo Geocoding.
     - `GET /api/v1/activities/rankings` for 7-day suitability rankings, accepting either `?locationId={id}` (selected from typeahead) or `?city={name}[&countryCode={ISO2}]` (submitted directly).
2. **Homonym Disambiguation & Safe Fallback (`London, GB` vs `London, CA`)**
   - Location matches include `id`, `region`, `country`, `countryCode`, `displayName`, `timezone`, and coordinates so the UI dropdown clearly distinguishes homonym cities and passes an unambiguous `locationId` to `/rankings`.
   - If a user submits an ambiguous partial string directly to `/rankings?city=Lon` (pressing Enter without selecting a dropdown suggestion), the API returns `HTTP 300 Multiple Choices` (`AMBIGUOUS_LOCATION`) with candidate matches so the UI can prompt *"Did you mean…?"* instead of silently guessing a city on the wrong continent.
   - Conversely, zero hits on `/locations?q=Xyzzyville` returns `HTTP 200` with `matches: []` (clean empty dropdown state), whereas requesting rankings for a non-existent city returns `HTTP 404` (`LOCATION_NOT_FOUND`).
3. **Dual UX Views from One Normalized Ranking Payload**
   - Every day contains all 4 canonical activities (`Skiing`, `Surfing`, `Outdoor Sightseeing`, `Indoor Sightseeing`) pre-sorted `rank: 1..4` by descending `suitabilityScore` (`0..100`), paired with a categorical `suitabilityBand` (`EXCELLENT | GOOD | FAIR | POOR`) for UI badges and human-readable weather `reasoning`.
   - Using a normalized `0..100` score alongside daily `rank` supports **both** primary UI layouts without duplicating business logic in the browser:
     - *"What should I do on Tuesday?"* (read `dailyRankings[day].activities` in `rank` order `1..4`).
     - *"Which day of the next 7 days is best for Skiing?"* (compare `suitabilityScore` for `Skiing` across the 7 dates).
4. **Actionable Error Envelope (`retryable` Flag)**
   - Error responses return a machine-readable `code`, user-safe `message` (never leaking stack traces or internal upstream URLs), and `retryable: boolean` so the UI knows whether to render an inline input hint (`retryable: false` for `400`/`404`) or a **"Try Again"** CTA (`retryable: true` for `502`/`503`/`504`).

---

## 2. API Contract Under Test

Full runtime schemas live in [`src/contracts/activityApi.contract.ts`](src/contracts/activityApi.contract.ts) and are enforced via **Zod** on every response.

### 2.1 `GET /api/v1/locations` — Partial & Full City Discovery

| Query Param | Type | Required | Constraints & Behaviour |
| :--- | :--- | :--- | :--- |
| `q` | `string` | Yes | Trimmed length `2..100`. Case- and diacritic-insensitive prefix/full match (`"sao paulo"` matches `"São Paulo"`). |
| `limit` | `integer` | No | `1..20` (default `10`). Caps returned suggestions. |

**`200 OK` Response (`LocationSearchResponse`)**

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
    }
  ]
}
```

### 2.2 `GET /api/v1/activities/rankings` — 7-Day Activity Suitability Rankings

| Query Param | Type | Required | Constraints & Behaviour |
| :--- | :--- | :--- | :--- |
| `city` | `string` | Conditional | Required unless `locationId` is provided. Trimmed length `2..100`. |
| `countryCode` | `string` | No | Optional ISO-3166-1 alpha-2 filter (e.g., `GB`, `CA`, `FR`) when querying by `city`. |
| `locationId` | `integer` | Conditional | Positive Open-Meteo location ID chosen from `/api/v1/locations` for unambiguous resolution. |

**`200 OK` Response (`ActivityRankingResponse`)**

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

### 2.3 Ambiguity & Error Status Codes

| HTTP Status | Contract Code | `retryable` | Trigger Condition |
| :--- | :--- | :--- | :--- |
| `300 Multiple Choices` | `AMBIGUOUS_LOCATION` | — | Partial `city` query on `/rankings` matches multiple candidate cities with no exact match (`matches[]` included). |
| `400 Bad Request` | `INVALID_QUERY` | `false` | Missing, whitespace-only, `< 2` character, or `> 100` character query (rejected before calling Open-Meteo). |
| `404 Not Found` | `LOCATION_NOT_FOUND` | `false` | Valid `city` or `locationId` on `/rankings` does not match any known location. |
| `502 Bad Gateway` | `UPSTREAM_DATA_INVALID` | `true` | Open-Meteo returns malformed JSON, truncated arrays, or `null` daily meteorological values. |
| `503 Service Unavailable` | `UPSTREAM_WEATHER_UNAVAILABLE` | `true` | Open-Meteo responds with `5xx` or connection failure. |
| `504 Gateway Timeout` | `UPSTREAM_WEATHER_TIMEOUT` | `true` | Open-Meteo exceeds the SUT's upstream timeout (`<= 2000ms`), failing fast within the frontend's `4000ms` SLA. |

---

## 3. Handling the Open-Meteo Dependency

Calling the live public Open-Meteo endpoints (`geocoding-api.open-meteo.com`, `api.open-meteo.com`, `marine-api.open-meteo.com`) directly during automated BDD runs would make assertions non-deterministic (real weather changes hourly, making it impossible to guarantee snow in July or thunderstorms in London) and prevent fault-injection testing (`503` outages, timeouts, `null` model datapoints).

To keep tests fast, deterministic, and realistic at the HTTP boundary:

- **In-Process Open-Meteo HTTP Simulator ([`src/mocks/openMeteoMockServer.ts`](src/mocks/openMeteoMockServer.ts))**: Cucumber `BeforeAll` hooks start a local HTTP server on `http://127.0.0.1:4010` implementing Open-Meteo's actual wire routes and JSON schemas:
  - `GET /v1/search` & `GET /v1/get` (Open-Meteo Geocoding API with prefix matching, population sorting, and diacritic normalization).
  - `GET /v1/forecast` (Open-Meteo 7-day Daily Weather Forecast API with WMO `weather_code`, `temperature_2m_max/min`, `precipitation_sum`, `rain_sum`, `snowfall_sum`, and `wind_speed_10m_max`).
  - `GET /v1/marine` (Open-Meteo Marine API with `daily.wave_height_max` for coastal destinations vs `null` for landlocked cities).
- **Scenario-Scoped Weather Profiles & Fault Injection**: Declarative Gherkin `Given` steps configure deterministic weather regimes (`alpine-heavy-snow`, `coastal-surf-swell`, `mild-clear-sightseeing`, `severe-storm-washout`, `shifting-7day-front`, `null-corrupted-datapoints`) or inject service-scoped `503` errors and response delays, resetting automatically before every scenario.
- **Upstream Call Verification**: The simulator records incoming requests so validation tests can assert that invalid inputs (`""`, `"   "`, `"A"`) are rejected at the API boundary with **zero** wasted calls to Open-Meteo.
- **Connecting the Future SUT**: The SUT only needs its upstream base URLs externalized via environment variables (e.g., `OPEN_METEO_GEOCODING_BASE_URL` / `OPEN_METEO_FORECAST_BASE_URL` / `OPEN_METEO_MARINE_BASE_URL` pointed at `http://127.0.0.1:4010` in component-test environments).

---

## 4. Repository Structure

```text
├── features/
│   ├── location_search.feature       # Partial/full search, homonym disambiguation, diacritics & empty state
│   ├── activity_ranking.feature      # 7-day contract invariants, climate suitability rules & multi-day shifts
│   └── error_and_resilience.feature  # Input validation, 300 ambiguity fallback & Open-Meteo 503/timeout/null faults
├── src/
│   ├── clients/
│   │   └── activityApiClient.ts      # Typed HTTP client with timeout SLA & spec-first transport diagnostics
│   ├── config/
│   │   └── env.ts                    # Environment configuration (SUT_BASE_URL, simulator host/port, timeouts)
│   ├── contracts/
│   │   └── activityApi.contract.ts   # Zod schemas & TypeScript types pinning down the v1 REST contract
│   ├── mocks/
│   │   ├── openMeteoMockServer.ts    # Local HTTP simulator for Open-Meteo Geocoding, Forecast & Marine APIs
│   │   └── fixtures/                 # Schema-accurate Open-Meteo location catalog & 7-day weather profiles
│   └── support/
│       ├── world.ts                  # Custom Cucumber World with status & contract assertion helpers
│       ├── hooks.ts                  # Simulator lifecycle & JSON failure trace attachments for HTML reports
│       └── steps/                    # Domain-focused step definitions mapped to Gherkin features
├── cucumber.js                       # Cucumber runner profiles & HTML/JSON report configuration
├── package.json
└── tsconfig.json
```

---

## 5. Prerequisites & Running the Suite

- **Node.js**: `>= 18.18.0` (tested on Node 18, 20, and 22+)

```bash
# 1. Install dependencies
npm install

# 2. Verify strict TypeScript compilation
npm run typecheck

# 3. Validate Gherkin syntax & step bindings without executing HTTP calls
npm run dry-run

# 4. Run the full BDD specification suite (23 scenarios)
npm test

# Optional: Run subsets by tag or feature
npm run test:smoke
npm run test:location
npm run test:ranking
npm run test:resilience
```

### Expected Spec-First Red Output

With no SUT running on `http://127.0.0.1:3000`, `npm test` completes in `< 1s` and fails in an explicit **Spec-First Red State**, pinpointing the exact HTTP request attempted, the active Open-Meteo simulator state, and the expected response contract for each scenario. Rich execution artifacts (including attached JSON diagnostics per scenario) are written to `reports/cucumber-report.html` and `reports/cucumber-report.json`.

To point the suite at a running SUT implementation:

```bash
SUT_BASE_URL=http://127.0.0.1:3000 npm test
```

---

## 6. Assumptions, Trade-offs & Deliberate Omissions

### Key Assumptions
- **Surfing Suitability Requires Marine Context**: Atmospheric weather alone cannot distinguish a coastal surf town from a warm, breezy inland city. We assume the SUT enriches coastal forecasts with Open-Meteo's Marine API (`daily.wave_height_max`, which uses the same free no-key HTTP model) or treats non-coastal locations (`wave_height_max: null`) as unsuitable for surfing.
- **Qualitative Ranking Assertions Over Brittle Exact Score Formulas**: Tests assert exact contract bounds (`0..100`), monotonic ordering (`rank 1..4` descending by `suitabilityScore`), suitability bands, relative ordering between activities, and weather-grounded `reasoning` keywords—avoiding coupling tests to an arbitrary weighting formula (e.g., asserting `score === 94.2`) before product/engineering calibrate exact weights.
- **Local Timezone 7-Day Window**: The 7 consecutive forecast dates (`YYYY-MM-DD`) represent local calendar days in the resolved location's IANA `timezone` (`timezone=auto` in Open-Meteo).

### Trade-offs & Omissions
- **No Live Open-Meteo Contract Check in Default `npm test`**: Keeping `npm test` 100% offline/local guarantees sub-second, flake-free execution in CI. In a production pipeline, we would pair this component suite with a scheduled lightweight contract probe against live `open-meteo.com` to detect upstream schema drift early (e.g., Open-Meteo's documented `null` datapoint edge cases on certain regional models).
- **Tie-Breaking Policy**: When two activities yield identical `suitabilityScore` values on a given day, our contract requires non-increasing score ordering (`score[i] >= score[i+1]`) and unique ranks `1..4`. Deterministic secondary tie-breaking (e.g., alphabetical or outdoor-first preference) would be finalized with Product during story refinement.
- **Non-Functional Scope Omitted from Functional BDD**: Authentication/rate-limiting (`429`), HTTP cache headers (`Cache-Control` / `ETag` for popular cities like London), localization (`Accept-Language` for translated `reasoning`), and load testing (k6) were intentionally omitted to keep the BDD specification focused on core functional behaviour.
- **AI-Assisted Workflow**: AI tooling was used to accelerate Open-Meteo schema research, fixture generation, and TypeScript scaffolding, while API contract boundaries, UX disambiguation semantics, fault-injection coverage, and ranking invariants were explicitly designed and verified against a scratch reference stub to ensure zero false-positive or broken step definitions.
