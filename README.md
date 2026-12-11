<div align="center" id="top">

<img src="./assets/banner.svg" alt="Activity Ranking API — Specification-First BDD Test Suite" width="100%" />

<br />

[![CI Pipeline](https://github.com/sagarvarulegit/collinsongroup-challenge1-sdet/actions/workflows/ci.yml/badge.svg)](https://github.com/sagarvarulegit/collinsongroup-challenge1-sdet/actions/workflows/ci.yml)

[![TypeScript](https://img.shields.io/badge/TypeScript_5.8-Strict_Mode-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](./tsconfig.json)
[![Cucumber.js](https://img.shields.io/badge/Cucumber.js_11-Gherkin_BDD-23D96C?style=for-the-badge&logo=cucumber&logoColor=white)](./features)
[![Native Fetch](https://img.shields.io/badge/Native_Fetch-Primary_Engine-9333EA?style=for-the-badge&logo=node.js&logoColor=white)](./src/clients/transports/fetchTransport.ts)
[![Playwright](https://img.shields.io/badge/Playwright_API-Demo_Adapter-2EAD33?style=for-the-badge&logo=playwright&logoColor=white)](./src/clients/transports/playwrightTransport.ts)
[![Zod](https://img.shields.io/badge/Zod_v4-Runtime_Contracts-E11D48?style=for-the-badge&logo=zod&logoColor=white)](./src/contracts/activityApi.contract.ts)
[![AI Agents](https://img.shields.io/badge/AI_Agent_Ready-AGENTS.md_+_.agents-D946EF?style=for-the-badge)](./AGENTS.md)
[![Scenarios](https://img.shields.io/badge/BDD_Coverage-33_Scenarios-EC4899?style=for-the-badge)](./features)

<p>
  <a href="#-quick-start--dual-engine-execution"><kbd>🚀 Quick Start (Both Engines)</kbd></a>&nbsp;&nbsp;
  <a href="#-continuous-integration--github-actions-ci"><kbd>🔄 GitHub Actions CI</kbd></a>&nbsp;&nbsp;
  <a href="#-ai-agent-native-framework-agentsmd--agents"><kbd>🤖 AI Agents &amp; Skills</kbd></a>&nbsp;&nbsp;
  <a href="#-architecture--open-meteo-wire-simulator"><kbd>🏗️ Architecture</kbd></a>&nbsp;&nbsp;
  <a href="#-frontend-ux-design-decisions"><kbd>🎯 Frontend UX</kbd></a>&nbsp;&nbsp;
  <a href="#-api-contract-specification-v1"><kbd>📡 API Contract</kbd></a>&nbsp;&nbsp;
  <a href="#-weather-regimes--bdd-coverage-matrix"><kbd>🌦️ Weather Matrix</kbd></a>&nbsp;&nbsp;
  <a href="#-repository-map"><kbd>🗂️ Repo Map</kbd></a>&nbsp;&nbsp;
  <a href="#-assumptions-trade-offs--omissions"><kbd>⚖️ Trade-offs</kbd></a>
</p>

</div>

> [!IMPORTANT]
> **Why `npm test` Fails in a Meaningful Red State (By Design):** This is a **specification-first** BDD suite written *before* the backend exists. Running either solution (`npm run test:fetch` or `npm run test:playwright`) boots a real in-process **Open-Meteo HTTP Simulator** (`:4010`), fires real HTTP calls at `SUT_BASE_URL` (`http://127.0.0.1:3000`), and fails cleanly at the `Then` contract assertion with full request, active HTTP transport, upstream-stub, and schema diagnostics—while `npm run test:harness` and `npm run ci:verify` pass **100% green** to prove the mock server, Zod schemas, and both transports work out of the box.

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>🔌 Lean Default + Pluggable Playwright Demo</h3>
      <p>Defaults to <b>Pure Cucumber + Native Node <code>fetch</code></b> (zero external HTTP overhead), while showcasing an optional <b>Playwright <code>APIRequestContext</code></b> adapter behind an <code>HttpTransport</code> Strategy interface with zero Gherkin duplication.</p>
    </td>
    <td width="50%" valign="top">
      <h3>🤖 AI-Agent-Compatible &amp; GitHub Actions CI</h3>
      <p>Ships with <a href="./AGENTS.md"><code>AGENTS.md</code></a> + modular <a href="./.agents"><code>.agents/</code></a> skills, a Node 20/22 <a href="./.github/workflows/ci.yml">GitHub Actions CI matrix</a>, and green <code>npm run test:harness</code> unit self-tests validating Zod v4 contracts and the <code>:4010</code> stub.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>🧭 Frontend-First REST &amp; Wire Simulator</h3>
      <p>Splits fast keystroke autocomplete (<code>GET /api/v1/locations</code>) from 7-day ranking lookups (<code>GET /api/v1/activities/rankings</code>), backed by a local HTTP stub on <code>:4010</code> supporting <code>503</code>/<code>429</code>/timeout fault injection and bidirectional call spying.</p>
    </td>
    <td width="50%" valign="top">
      <h3>🔥 Strict Zod v4 &amp; Non-Obvious Traps</h3>
      <p>Enforces 7 consecutive ISO dates and monotonic <code>rank: 1..4</code> descending by <code>suitabilityScore</code> (<code>0..100</code>), while catching real defects like the <b><code>42.5°C</code> clear-sky desert heatwave trap</b> and Open-Meteo <code>null</code> model datapoints.</p>
    </td>
  </tr>
</table>

<img src="./assets/divider.svg" alt="" width="100%" />

## 🚀 Quick Start & Dual-Engine Execution

```bash
npm ci                    # Deterministic install (zero browser binaries downloaded)
npm run test:harness      # GREEN: Unit self-tests for Zod v4 schemas, :4010 Open-Meteo stub & both transports
npm run ci:verify         # GREEN: Full CI gate (typecheck + dry-run + harness tests + dual red-state audit)

# Solution A (Recommended Default) — Pure Cucumber + Native Node Fetch
npm run test:fetch

# Solution B (Architectural Demo) — Cucumber + Playwright APIRequestContext
npm run test:playwright
```

### ⚖️ Solution A vs. Solution B (Pluggable Transport Adapters)

| Dimension | Solution A: Pure Cucumber (`npm run test:fetch` — Default) | Solution B: Playwright + Cucumber (`npm run test:playwright` — Demo) |
| :--- | :--- | :--- |
| **Adapter Implementation** | [`src/clients/transports/fetchTransport.ts`](./src/clients/transports/fetchTransport.ts) | [`src/clients/transports/playwrightTransport.ts`](./src/clients/transports/playwrightTransport.ts) |
| **Underlying HTTP Engine** | Web-standard Node `fetch` + `AbortController` | `@playwright/test` `request.newContext()` (`APIRequestContext`) |
| **Playwright Loaded in Memory?** | **No** (lazily bypassed at runtime) | **Yes** (disposed cleanly per scenario in `After` hook) |
| **Browser Binaries Needed?** | None | None (`@playwright/test` skips browsers unless `playwright install` is invoked) |
| **Role in This Suite** | **Primary / Production Recommendation** (fastest startup, zero HTTP dependency overhead) | **Architectural Showcase Only** (demonstrates pluggable adapter swap for unified UI+API teams) |

> [!NOTE]
> **Side Note for Reviewers — Why Playwright Is Included Alongside Pure Cucumber (Demo Purpose Only):**
> For a **pure REST API** BDD test suite with no browser UI under test, pairing Playwright with Cucumber adds unnecessary package weight and per-scenario `APIRequestContext` initialization overhead (`~540ms` vs. `~160ms` on native Node `fetch`). **Pure Cucumber + Native `fetch` (`npm test` / `npm run test:fetch`) is therefore our recommended production choice.**
>
> We included the **Playwright + Cucumber (`npm run test:playwright`)** adapter **strictly as an architectural demonstration** in case reviewers want to see how the framework plugs into a Playwright-standardized ecosystem—proving that `HttpTransport` lets a team swap HTTP engines cleanly with **zero changes** to `.feature` files, step definitions, or Zod schemas, while lazy module loading keeps the default `fetch` runner 100% free of Playwright runtime overhead.

<p align="center">
  <img src="./assets/terminal-demo.svg" alt="Terminal preview of npm test showing Spec-First Red State diagnostics" width="100%" />
</p>

| Command | Active Engine | Scenarios / Checks | What It Validates |
| :--- | :---: | :---: | :--- |
| `npm run test:harness` | Both (`fetch` + `playwright`) | ![Green](https://img.shields.io/badge/8_Unit_Checks-10B981?style=flat-square) | **Exits 0:** Validates Zod v4 invariants, `:4010` stub, faults & both HTTP adapters |
| `npm run ci:verify` | Full CI Pipeline | ![Green](https://img.shields.io/badge/CI_Gate-10B981?style=flat-square) | **Exits 0:** `typecheck` + `dry-run` + `test:harness` + dual Spec-First Red audit |
| `npm run test:fetch` | ![Fetch](https://img.shields.io/badge/Native_Fetch-9333EA?style=flat-square) | ![33](https://img.shields.io/badge/33_Scenarios-8B5CF6?style=flat-square) | **Default:** Full BDD suite via zero-dependency Native Fetch + HTML report |
| `npm run test:playwright` | ![Playwright](https://img.shields.io/badge/Playwright_API-2EAD33?style=flat-square) | ![33](https://img.shields.io/badge/33_Scenarios-8B5CF6?style=flat-square) | **Demo:** Full BDD suite via Playwright `APIRequestContext` + HTML report |
| `npm run test:smoke` | ![Fetch](https://img.shields.io/badge/Native_Fetch-9333EA?style=flat-square) | ![6](https://img.shields.io/badge/6_Scenarios-10B981?style=flat-square) | `@smoke` critical path (Pure Cucumber) |
| `npm run test:playwright:smoke` | ![Playwright](https://img.shields.io/badge/Playwright_API-2EAD33?style=flat-square) | ![6](https://img.shields.io/badge/6_Scenarios-10B981?style=flat-square) | `@smoke` critical path (Playwright + Cucumber demo) |
| `npm run test:location` | Default / Env | ![10](https://img.shields.io/badge/10_Scenarios-06B6D4?style=flat-square) | Prefix search, homonyms, hyphens/apostrophes, diacritics & empty state |
| `npm run test:ranking` | Default / Env | ![8](https://img.shields.io/badge/8_Scenarios-F59E0B?style=flat-square) | 7-day climate rankings, `42.5°C` heatwave trap & shifting fronts |
| `npm run test:resilience` | Default / Env | ![15](https://img.shields.io/badge/15_Scenarios-EC4899?style=flat-square) | Input/param boundaries, `300` ambiguity & Open-Meteo faults |

> [!TIP]
> **Cross-Platform Profile & Env Switching:** Profiles (`-p fetch` / `-p playwright`) work identically on **Windows PowerShell, Windows CMD, macOS, and Linux** without extra shell wrappers. You can also set `HTTP_TRANSPORT=playwright` and `SUT_BASE_URL=http://127.0.0.1:3000` in `.env`!

<img src="./assets/divider.svg" alt="" width="100%" />

## 🔄 Continuous Integration — GitHub Actions CI

A common trap in specification-first repositories is running a naive `npm test` in CI before the backend exists—causing every commit to fail with a broken red build badge that hides real regressions (such as broken TypeScript types or unbound Gherkin steps).

Our workflow ([`.github/workflows/ci.yml`](./.github/workflows/ci.yml)) solves this with a **two-job pipeline** across **Node.js 20 and Node.js 22**:

| CI Job | Trigger | What It Enforces |
| :--- | :--- | :--- |
| 🟢 **`spec-and-harness-gate`** | Every `push` & `pull_request` on `main` | 1. `npm ci` (deterministic lockfile install)<br/>2. `npm run typecheck` (strict TS 5.8 + `noUnusedLocals` / `noUnusedParameters`)<br/>3. `npm run dry-run` (verifies all 33 scenarios / 181 steps bind cleanly)<br/>4. `npm run test:harness` (8 green unit/integration checks on Zod v4 schemas, `:4010` stub & both transports)<br/>5. `npm run ci:verify-red` (executes `smoke` and `playwright:smoke`, asserting both fail **exclusively** with `[SPEC-FIRST RED STATE]` and uploading `cucumber-report.html` + `cucumber-report.json` as downloadable artifacts) |
| 🚀 **`live-sut-contract-gate`** | `workflow_dispatch` (with `sut_base_url` input) | Runs all 33 scenarios expecting **100% green** across both `npm run test:fetch` and `npm run test:playwright` against a deployed or staging Activity Ranking API. |

<img src="./assets/divider.svg" alt="" width="100%" />

## 🤖 AI-Agent-Native Framework (`AGENTS.md` & `.agents/`)

This repository follows the open **`AGENTS.md` + `.agents/skills/*/SKILL.md`** standard so coding agents (**Gemini CLI / Antigravity, Claude Code, OpenAI Codex, Cursor, Windsurf, and GitHub Copilot**) can author BDD specs, extend upstream weather simulations, or build the backend SUT without breaking architectural invariants (such as accidentally faking the absent SUT inside the test harness).

| Artifact | Path | Purpose for Coding Agents |
| :--- | :--- | :--- |
| 🛡️ **Root Guardrails** | [`AGENTS.md`](./AGENTS.md) | Protects the intentional Spec-First Red State, mandates `npm run ci:verify`, and routes tasks. |
| 🥒 **Spec Architect Persona** | [`.agents/agents/bdd-spec-architect.md`](./.agents/agents/bdd-spec-architect.md) | Translates product/UX stories into declarative `Rule:` blocks and behavioural Gherkin invariants. |
| ⚡ **Contract & Chaos Persona** | [`.agents/agents/contract-and-chaos-engineer.md`](./.agents/agents/contract-and-chaos-engineer.md) | Maintains Zod v4 `.superRefine()` schemas, Fetch/Playwright transport parity, and `:4010` fault hygiene. |
| 🏗️ **SUT Builder Persona** | [`.agents/agents/sut-implementation-agent.md`](./.agents/agents/sut-implementation-agent.md) | Complete Red-to-Green blueprint enabling a backend coding agent to build the `:3000` microservice against `:4010`. |
| 📘 **4 Modular `SKILL.md` Playbooks** | [`.agents/skills/`](./.agents/skills/) | `author-bdd-scenario` • `extend-open-meteo-simulator` • `evolve-api-contract-and-transports` • `verify-sut-red-to-green` |

<img src="./assets/divider.svg" alt="" width="100%" />

## 🏗️ Architecture & Open-Meteo Wire Simulator

Hitting live `open-meteo.com` endpoints in automated tests makes assertions non-deterministic (real forecasts change hourly, making it impossible to assert snow in July) and prevents fault injection (`503` outages, `429` throttling, timeouts, or `null` model arrays).

Cucumber `BeforeAll` hooks boot a zero-dependency **Open-Meteo HTTP Simulator** ([`src/mocks/openMeteoMockServer.ts`](./src/mocks/openMeteoMockServer.ts)) on `http://127.0.0.1:4010`:

<p align="center">
  <img src="./assets/architecture-diagram.svg" alt="4-Stage BDD Harness, Pluggable HTTP Transports, and Open-Meteo Simulator Architecture" width="100%" />
</p>

- 🔍 **Bidirectional Call Spying:** Happy-path ranking tests assert that the SUT genuinely queried Open-Meteo `/v1/forecast` near the resolved city's coordinates (preventing a hardcoded fake SUT from passing), while `400 INVALID_QUERY` tests assert **zero** upstream calls were wasted.
- 🔌 **Environment-Driven SUT Wiring:** The future SUT simply externalizes `OPEN_METEO_GEOCODING_BASE_URL`, `OPEN_METEO_FORECAST_BASE_URL`, and `OPEN_METEO_MARINE_BASE_URL` (pointing to `http://127.0.0.1:4010` in test environments; see [`.env.example`](./.env.example)).

<img src="./assets/divider.svg" alt="" width="100%" />

## 🎯 Frontend UX Design Decisions

Although we are testing an API rather than a browser UI, every contract boundary was designed around real travel frontend user journeys:

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'primaryColor': '#F3E8FF', 'primaryTextColor': '#1E103D', 'primaryBorderColor': '#9333EA', 'lineColor': '#DB2777', 'secondaryColor': '#FCE7F3', 'tertiaryColor': '#FDF4FF', 'actorBkg': '#FAF5FF', 'actorBorder': '#7E22CE', 'actorTextColor': '#2E1065', 'noteBkgColor': '#FDF2F8', 'noteBorderColor': '#EC4899', 'noteTextColor': '#831843'}}}%%
sequenceDiagram
  actor User as Traveller
  participant UI as Frontend Search UI
  participant SUT as Activity Ranking API
  participant OM as Open-Meteo Simulator

  Note over User,OM: Flow 1 — Debounced Typeahead & Homonym Disambiguation
  User->>UI: Types partial prefix "Lon"
  UI->>SUT: GET /api/v1/locations?q=Lon&limit=5
  SUT->>OM: GET /v1/search?name=Lon&count=5
  OM-->>SUT: London (GB), London (CA), Long Beach (US)
  SUT-->>UI: 200 OK (Disambiguated matches with locationId & displayName)

  User->>UI: Selects "London, Ontario, Canada" (id=6058560)
  UI->>SUT: GET /api/v1/activities/rankings?locationId=6058560
  SUT->>OM: GET /v1/get?id=6058560 + /v1/forecast + /v1/marine
  OM-->>SUT: 7-day meteorological & wave payload
  SUT-->>UI: 200 OK (Resolved location + 7 days x 4 ranked activities)

  Note over User,SUT: Flow 2 — Pressing Enter Directly on Ambiguous Input
  User->>UI: Submits ambiguous partial string "Lon"
  UI->>SUT: GET /api/v1/activities/rankings?city=Lon
  SUT-->>UI: 300 Multiple Choices (AMBIGUOUS_LOCATION + candidate matches)
```

| UX Scenario | Design Choice | Frontend Benefit |
| :--- | :--- | :--- |
| ⌨️ **Search-as-You-Type** | Separate `GET /api/v1/locations` & `GET /api/v1/activities/rankings` | Clean static TypeScript response types on the client; zero wasted forecast calls per keystroke. |
| 🌍 **Homonym Cities (`London` / `Paris`)** | `LocationMatch` exposes `id`, `region`, `countryCode`, `displayName`, `timezone` | Clicking *"London, Ontario, Canada"* passes `?locationId=6058560` so users never receive UK weather by mistake. |
| ❓ **Ambiguous Direct Submit (`?city=Lon`)** | ![300](https://img.shields.io/badge/300-AMBIGUOUS__LOCATION-F59E0B?style=flat-square) with `matches[]` | Lets the UI render a *"Did you mean…?"* picker instead of silently guessing the wrong continent. |
| 📭 **Empty Dropdown vs. Invalid City** | `/locations` -> ![200](https://img.shields.io/badge/200-matches:_[]-10B981?style=flat-square) • `/rankings` -> ![404](https://img.shields.io/badge/404-LOCATION__NOT__FOUND-F97316?style=flat-square) | Zero autocomplete hits render a calm empty dropdown state, while invalid forecast lookups return a clear 404. |
| 📊 **Day-First & Activity-First Views** | Both `rank` (`1..4`) and `suitabilityScore` (`0..100`) + `suitabilityBand` | Powers *"What should I do on Tuesday?"* **and** *"Which day this week is best for Skiing?"* from one payload. |
| 🔄 **Actionable Error Recovery** | `error.retryable` boolean + sanitized `error.message` | Tells the UI whether to highlight the search input (`retryable: false`) or show a **Try Again** button (`retryable: true`). |

<p align="right"><a href="#top">⬆️ Back to top</a></p>

<img src="./assets/divider.svg" alt="" width="100%" />

## 📡 API Contract Specification (`v1`)

All schemas and cross-field refinements live in [`src/contracts/activityApi.contract.ts`](./src/contracts/activityApi.contract.ts).

### 1️⃣ `GET /api/v1/locations` — Partial & Full City Discovery

| Query Param | Type | Required | Validation & Normalization Rules |
| :--- | :--- | :---: | :--- |
| `q` | `string` | ✅ | Trimmed length `2..100`. Case-, punctuation-, and diacritic-tolerant (`"sao paulo"` -> `"São Paulo"`, `"St Johns"` -> `"St. John's"`). |
| `limit` | `integer` | Optional | `1..20` (default `10`). Values `<= 0` or `> 20` fail fast with ![400](https://img.shields.io/badge/400-INVALID__QUERY-EF4444?style=flat-square). |

<details>
<summary>🟢 <b>Expand <code>200 OK</code> JSON Example — <code>LocationSearchResponse</code></b></summary>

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

### 2️⃣ `GET /api/v1/activities/rankings` — 7-Day Activity Suitability Rankings

| Query Param | Type | Required | Validation Rules |
| :--- | :--- | :---: | :--- |
| `city` | `string` | Conditional | Required unless `locationId` is supplied. Trimmed length `2..100`. |
| `countryCode` | `string` | Optional | ISO-3166-1 alpha-2 country filter (`GB`, `CA`, `FR`) when querying by `city`. |
| `locationId` | `integer` | Conditional | Positive ID selected from `/api/v1/locations`. Non-numeric or `<= 0` values return ![400](https://img.shields.io/badge/400-INVALID__QUERY-EF4444?style=flat-square). |

**Suitability Bands:** ![EXCELLENT](https://img.shields.io/badge/EXCELLENT-80..100-10B981?style=flat-square) ![GOOD](https://img.shields.io/badge/GOOD-60..79-3B82F6?style=flat-square) ![FAIR](https://img.shields.io/badge/FAIR-35..59-F59E0B?style=flat-square) ![POOR](https://img.shields.io/badge/POOR-0..34-64748B?style=flat-square)

<details open>
<summary>🟢 <b>Expand <code>200 OK</code> JSON Example — <code>ActivityRankingResponse</code></b></summary>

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

### 3️⃣ Ambiguity & Error Status Matrix

| HTTP Status | Contract Code | Retryable | Trigger Condition |
| :--- | :--- | :---: | :--- |
| ![300](https://img.shields.io/badge/300-Multiple_Choices-F59E0B?style=flat-square) | `AMBIGUOUS_LOCATION` | — | Partial `city` query on `/rankings` matches multiple cities with no exact match (`matches[]` included). |
| ![400](https://img.shields.io/badge/400-Bad_Request-EF4444?style=flat-square) | `INVALID_QUERY` | `false` | Blank, whitespace, `< 2` or `> 100` char query, invalid `limit`, or malformed `locationId` (**0 Open-Meteo calls**). |
| ![404](https://img.shields.io/badge/404-Not_Found-F97316?style=flat-square) | `LOCATION_NOT_FOUND` | `false` | Valid `city` or `locationId` on `/rankings` matches no known city or town. |
| ![502](https://img.shields.io/badge/502-Bad_Gateway-8B5CF6?style=flat-square) | `UPSTREAM_DATA_INVALID` | `true` | Open-Meteo returns malformed JSON, truncated arrays, or `null` daily meteorological datapoints. |
| ![503](https://img.shields.io/badge/503-Service_Unavailable-EC4899?style=flat-square) | `UPSTREAM_WEATHER_UNAVAILABLE` | `true` | Open-Meteo responds with `5xx`, `429` rate-limiting, or connection refusal. |
| ![504](https://img.shields.io/badge/504-Gateway_Timeout-F43F5E?style=flat-square) | `UPSTREAM_WEATHER_TIMEOUT` | `true` | Open-Meteo exceeds SUT timeout (`<= 2000ms`), failing fast inside the `4000ms` frontend SLA. |

<details>
<summary>🟠 <b>Expand <code>300</code> Ambiguity & <code>4xx/5xx</code> Error JSON Envelopes</b></summary>

```json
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
{
  "error": {
    "code": "UPSTREAM_WEATHER_UNAVAILABLE",
    "message": "Weather forecast provider is temporarily unavailable. Please try again shortly.",
    "retryable": true
  }
}
```

</details>

<p align="right"><a href="#top">⬆️ Back to top</a></p>

<img src="./assets/divider.svg" alt="" width="100%" />

## 🌦️ Weather Regimes & BDD Coverage Matrix

<p align="center">
  <img src="./assets/weather-cards.svg" alt="5-Card Meteorological Suitability Showcase including the 42.5C Extreme Heatwave Trap" width="100%" />
</p>

| Simulated Profile | Open-Meteo Meteorological & Marine Inputs | Expected Winner | Quality Risk / Edge Case Pinned Down |
| :--- | :--- | :--- | :--- |
| ❄️ `alpine-heavy-snow` | WMO `75`, `18.5cm` snow, `-3.5°C`, inland | **Skiing** ![EXCELLENT](https://img.shields.io/badge/EXCELLENT-10B981?style=flat-square) | Snow depth + sub-zero thresholds & snowfall reasoning. |
| 🏄 `coastal-surf-swell` | WMO `1`, `24°C`, `1.8m` coastal waves, `19 km/h` wind | **Surfing** ![RANK 1](https://img.shields.io/badge/RANK_1-06B6D4?style=flat-square) | Separates coastal surf swells from warm landlocked cities (`Skiing` = `POOR`). |
| ☀️ `mild-clear-sightseeing` | WMO `0` (Clear), `22°C`, `0mm` rain, inland | **Outdoor Sightseeing** ![EXCELLENT](https://img.shields.io/badge/EXCELLENT-10B981?style=flat-square) | Clear-sky + `22°C` reasoning & upstream `/v1/forecast` coordinate check. |
| ⛈️ `severe-storm-washout` | WMO `95` (Thunderstorm), `34mm` rain, `66 km/h` gusts | **Indoor Sightseeing** ![RANK 1](https://img.shields.io/badge/RANK_1-8B5CF6?style=flat-square) | Demotes exposed outdoor/water activities to `POOR` during storms. |
| 🔥 `extreme-desert-heatwave` | WMO `0` (Clear), `0mm` rain, **`42.5°C`**, `0.3m` flat sea | **Indoor Sightseeing** ![RANK 1](https://img.shields.io/badge/TRAP_GUARD-E11D48?style=flat-square) | **Heatwave Trap:** Prevents naive *"clear + dry = Outdoor #1"* scoring in unsafe heat. |
| 🔀 `shifting-7day-front` | Days 1–2 Snow -> Days 3–4 Storm -> Days 5–7 Clear `22°C` | Flips daily (`Skiing` -> `Indoor` -> `Outdoor`) | Validates daily winner flips **and** cross-day suitability comparisons per activity. |
| 🧩 `null-corrupted-datapoints` | `null` entries in `daily.weather_code` & `temperature_2m_max` | ![502](https://img.shields.io/badge/502_UPSTREAM__DATA__INVALID-8B5CF6?style=flat-square) | Protects against real-world Open-Meteo `null` model datapoint regressions (`500` NPEs). |

<img src="./assets/divider.svg" alt="" width="100%" />

## 🗂️ Repository Map

```text
collinsongroup-challenge1-sdet/
├── 🤖 .agents/
│   ├── README.md                         # Agent workspace index & prompt routing matrix
│   ├── agents/                           # Specialized SDET & Backend SUT role personas
│   │   ├── bdd-spec-architect.md
│   │   ├── contract-and-chaos-engineer.md
│   │   └── sut-implementation-agent.md
│   └── skills/                           # Progressive-disclosure SKILL.md task playbooks
│       ├── author-bdd-scenario/SKILL.md
│       ├── extend-open-meteo-simulator/SKILL.md
│       ├── evolve-api-contract-and-transports/SKILL.md
│       └── verify-sut-red-to-green/SKILL.md
├── 🔄 .github/
│   └── workflows/
│       └── ci.yml                        # Node 20/22 GitHub Actions spec, harness & artifact pipeline
├── 🎨 assets/
│   ├── banner.svg                        # Purple-Pink hero banner & 4 activity cards
│   ├── terminal-demo.svg                 # Animated macOS CLI preview of Spec-First Red diagnostics
│   ├── architecture-diagram.svg          # Purple-Pink 4-stage BDD & dual-transport diagram
│   ├── weather-cards.svg                 # 5-regime meteorological showcase (incl. 42.5°C heatwave trap)
│   └── divider.svg                       # Full-spectrum gradient section divider
├── 🥒 features/
│   ├── location_search.feature           # 10 scenarios — typeahead, homonyms, punctuation & diacritics
│   ├── activity_ranking.feature          #  8 scenarios — 7-day rankings, heatwave trap & shifting fronts
│   └── error_and_resilience.feature      # 15 scenarios — param boundaries, 300 ambiguity & upstream faults
├── ⚙️ src/
│   ├── clients/
│   │   ├── activityApiClient.ts          # Unified client delegating to active HttpTransport adapter
│   │   └── transports/
│   │       ├── httpTransport.ts          # Pluggable transport Strategy interface
│   │       ├── fetchTransport.ts         # Solution A (Default) — Pure Cucumber + Native Node Fetch
│   │       └── playwrightTransport.ts    # Solution B (Demo)    — Cucumber + Playwright APIRequestContext
│   ├── config/env.ts                     # Environment configuration (SUT_BASE_URL, HTTP_TRANSPORT, SLA)
│   ├── contracts/activityApi.contract.ts # Zod v4 schemas & cross-field ranking/date invariants
│   ├── mocks/
│   │   ├── openMeteoMockServer.ts        # In-process Open-Meteo Geocoding, Forecast & Marine simulator
│   │   └── fixtures/                     # Schema-accurate location catalog & 7-day weather profiles
│   ├── selftest/
│   │   ├── harness.selftest.ts           # Green unit self-tests for schemas, :4010 stub & both transports
│   │   └── verifySpecFirstRed.ts         # CI gate verifying clean Spec-First Red diagnostics & HTML reports
│   └── support/
│       ├── world.ts                      # Custom Cucumber World & contract assertion helpers
│       ├── hooks.ts                      # Simulator & Playwright context lifecycle + JSON trace attachments
│       └── steps/                        # Declarative TypeScript step definitions
├── AGENTS.md                             # Root AI coding agent operational manual & guardrails
├── .env.example
├── .nvmrc                                # Pins Node.js 20 LTS for reproducible local & CI runs
├── cucumber.js                           # Profiles: default, fetch, playwright, smoke, playwright:smoke
├── package-lock.json                     # Deterministic dependency lockfile for npm ci
├── package.json
└── tsconfig.json
```

<img src="./assets/divider.svg" alt="" width="100%" />

## ⚖️ Assumptions, Trade-offs & Omissions

- 🔌 **Why Native `fetch` Is Default & Playwright Is Included Only as a Demo:** Layering Playwright onto Cucumber for a pure REST API suite adds unnecessary dependency weight and context-creation overhead (`~540ms` vs. `~160ms`). We therefore default `npm test` to **Pure Cucumber + built-in Node `fetch`**, and include `PlaywrightApiTransport` **strictly as an architectural demo** of the `HttpTransport` Strategy Pattern (showing how teams with unified Playwright UI + API repositories can swap the transport layer cleanly while lazy loading keeps the default runner 100% Playwright-free at runtime).
- 🧪 **Testing the Test Harness (`npm run test:harness` & GitHub Actions CI):** Because all 33 Gherkin scenarios intentionally fail against the absent `:3000` SUT, we pair them with a green `node:test` harness suite (`src/selftest/`) and a Node 20/22 GitHub Actions workflow (`.github/workflows/ci.yml`) so reviewers get immediate green CI proof that our Zod v4 `.superRefine()` invariants, `:4010` Open-Meteo fault simulator, and both HTTP transports execute accurately.
- 🌊 **Marine Context for Surfing:** Atmospheric data alone cannot distinguish a coastal surf break from a warm, breezy inland city (or flat `0.3m` Gulf water). We assume the SUT pairs Open-Meteo's Forecast API with Open-Meteo's free keyless Marine API (`daily.wave_height_max`) or scores non-coastal coordinates as unsuitable for surfing.
- 📏 **Behavioural Invariants Over Arbitrary Formula Weights:** Tests assert valid score bounds (`0..100`), monotonic daily ranking (`rank 1..4`), suitability bands, relative ordering between activities, and weather-grounded `reasoning` keywords—avoiding brittle magic-number assertions (`score === 93.4`) before Product/Engineering calibrate exact weights.
- ⚡ **Offline Determinism vs. Upstream Schema Drift:** Running 100% locally against the in-process HTTP simulator guarantees sub-second, zero-flake CI feedback. In production, we would pair this suite with a scheduled lightweight contract probe against live `open-meteo.com` to detect upstream schema changes early.
- 🎯 **Deliberate Functional Scope:** Secondary tie-breaking (when two activities share an identical score), HTTP caching headers (`Cache-Control` / `ETag` for popular cities), `Accept-Language` localization, and k6 load tests were intentionally kept outside this functional BDD specification.
- 🤖 **AI-Agent-Native Engineering Workflow:** In addition to using AI to accelerate Open-Meteo schema research, fixture curation, and visual SVG documentation, the repository itself is structured with [`AGENTS.md`](./AGENTS.md) and [`.agents/`](./.agents/) personas/skills so human engineers and coding agents share enforceable guardrails across specification authoring and Red-to-Green SUT delivery.

<p align="right"><a href="#top">⬆️ Back to top</a></p>
