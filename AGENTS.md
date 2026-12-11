# AGENTS.md — AI Coding Agent Operational Guide

This repository is an **AI-Agent-Compatible, Specification-First BDD Test Framework** for the **Activity Ranking API (City-Based 7-Day Weather Forecast Integration)**.

Read this file first before modifying features, TypeScript contracts, HTTP transports, or upstream Open-Meteo mocks. For task-specific workflows, load the progressive-disclosure playbooks in [`.agents/skills/`](./.agents/skills/) and role personas in [`.agents/agents/`](./.agents/agents/).

---

## 1. Critical Architectural Guardrail: Spec-First Red State Is Intentional

- **No Backend SUT Lives in This Repository:** By design, this suite was authored *before* the backend microservice (`SUT_BASE_URL`, default `http://127.0.0.1:3000`) exists.
- **Expected Baseline Outcome:** Running `npm test`, `npm run test:fetch`, or `npm run test:playwright` without a running SUT **must** boot the local Open-Meteo HTTP simulator (`http://127.0.0.1:4010`), send real HTTP requests to `http://127.0.0.1:3000`, and fail cleanly in the `Then` assertion layer with `[SPEC-FIRST RED STATE]` diagnostics.
- **NEVER "Fix" Red Tests by Faking the SUT Inside the Test Harness:** Do **not** stub `ActivityApiClient`, intercept `fetch`/`APIRequestContext`, or auto-start a fake SUT inside Cucumber hooks just to make `npm test` exit `0` when no SUT is provided.

---

## 2. Mandatory Verification Loop (Run Before Finishing Any Task)

Every change to `.feature` files, step definitions, schemas, transports, or fixtures must pass our one-command CI verification pipeline (`npm run ci:verify`), which runs all four gates in order:

```bash
# Single-command full CI gate (exits 0 when harness is healthy and Spec-First Red State is intact):
npm run ci:verify

# Individual gates executed by ci:verify:
npm run typecheck      # Strict TS + noUnusedLocals + noUnusedParameters
npm run dry-run        # 100% Gherkin step binding check (33 scenarios / 181 steps)
npm run test:harness   # Green unit self-tests for Zod v4 contracts, :4010 simulator & both transports
npm run ci:verify-red  # Asserts clean [SPEC-FIRST RED STATE] + HTML/JSON report output on Fetch & Playwright
```

If a candidate SUT is running on `SUT_BASE_URL`, run the full 33-scenario green contract regression across **both** HTTP engines:

```bash
npm run test:fetch
npm run test:playwright
```

---

## 3. Core Architectural Invariants

1. **Single Source of Contract Truth (`src/contracts/activityApi.contract.ts`):**
   - All REST payload shapes (`LocationSearchResponseSchema`, `ActivityRankingResponseSchema`, `AmbiguousLocationResponseSchema`, `ApiErrorResponseSchema`) are enforced via **Zod v4** schemas and `.superRefine()` invariants.
   - Never duplicate ad-hoc JSON structural checks in step definitions when a Zod refinement belongs in `activityApi.contract.ts`.
2. **Dual-Transport Parity & Zero-Footprint Lazy Loading (`src/clients/`):**
   - `ActivityApiClient` delegates all HTTP calls to the `HttpTransport` interface (`src/clients/transports/httpTransport.ts`).
   - Any new endpoint method or request option **must** work identically on both `NativeFetchTransport` (`fetchTransport.ts`) and `PlaywrightApiTransport` (`playwrightTransport.ts`).
   - Preserve lazy `require('./transports/playwrightTransport')` inside `createHttpTransport()` so `npm run test:fetch` runs with **zero Playwright modules loaded in memory**.
   - Never add `npx playwright install` to setup/CI scripts—`APIRequestContext` operates over Node's HTTP stack with zero browser binaries required.
3. **Offline Deterministic Open-Meteo Wire Simulation (`src/mocks/`):**
   - Never call live `https://open-meteo.com` inside automated Cucumber runs.
   - All geocoding (`/v1/search`, `/v1/get`), 7-day meteorological (`/v1/forecast`), and coastal wave (`/v1/marine`) responses are served deterministically by `OpenMeteoMockServer` on `127.0.0.1:4010`.
   - Maintain **bidirectional call spying**: happy-path forecast scenarios verify `/v1/forecast` was queried near the city's coordinates, and `400 INVALID_QUERY` scenarios verify `0` upstream Open-Meteo requests were made.
4. **Declarative, Behaviour-Driven Gherkin (`features/`):**
   - Organize scenarios under `Rule:` blocks using domain concepts (`"alpine-heavy-snow"`, `"extreme-desert-heatwave"`, `"shifting-7day-front"`).
   - Assert **behavioural invariants** (score bounds `0..100`, monotonic `rank` `1..4`, suitability bands `EXCELLENT | GOOD | FAIR | POOR`, relative activity ordering, and weather-grounded `reasoning` keywords) rather than brittle magic numbers (`suitabilityScore === 93.4`).

---

## 4. Specialized Agents & Progressive-Disclosure Skills (`.agents/`)

Load only the skill or agent file matching your active task to keep context focused:

### Agent Role Definitions (`.agents/agents/`)
| Agent File | When to Adopt This Persona |
| :--- | :--- |
| [`.agents/agents/bdd-spec-architect.md`](./.agents/agents/bdd-spec-architect.md) | Designing Gherkin features, `Rule:` hierarchies, UX disambiguation flows, and reusable step definitions. |
| [`.agents/agents/contract-and-chaos-engineer.md`](./.agents/agents/contract-and-chaos-engineer.md) | Modifying Zod v4 API contracts, HTTP transports (`fetch` / `playwright`), or Open-Meteo fault-injection profiles. |
| [`.agents/agents/sut-implementation-agent.md`](./.agents/agents/sut-implementation-agent.md) | Building or debugging the backend Activity Ranking API (`:3000`) to turn all 33 red scenarios green. |

### Actionable Task Skills (`.agents/skills/`)
| Skill | Path | Trigger / Task Scope |
| :--- | :--- | :--- |
| `author-bdd-scenario` | [`.agents/skills/author-bdd-scenario/SKILL.md`](./.agents/skills/author-bdd-scenario/SKILL.md) | Add or update Gherkin scenarios in `features/*.feature` and bind TypeScript steps in `src/support/steps/*.ts`. |
| `extend-open-meteo-simulator` | [`.agents/skills/extend-open-meteo-simulator/SKILL.md`](./.agents/skills/extend-open-meteo-simulator/SKILL.md) | Add cities to `GEOCODING_CATALOG`, author 7-day weather/marine profiles, or add upstream fault modes on `:4010`. |
| `evolve-api-contract-and-transports` | [`.agents/skills/evolve-api-contract-and-transports/SKILL.md`](./.agents/skills/evolve-api-contract-and-transports/SKILL.md) | Change REST request/response schemas in Zod v4 or extend `ActivityApiClient` across Fetch & Playwright adapters. |
| `verify-sut-red-to-green` | [`.agents/skills/verify-sut-red-to-green/SKILL.md`](./.agents/skills/verify-sut-red-to-green/SKILL.md) | Wire a live SUT on `:3000` to the `:4010` simulator, run dual-engine verification, and triage failure trace JSONs. |

---

## 5. Repository Quick Map

- `features/` — `location_search.feature` (10), `activity_ranking.feature` (8), `error_and_resilience.feature` (15)
- `src/contracts/activityApi.contract.ts` — Zod v4 REST schemas & cross-field ranking/date invariants
- `src/clients/activityApiClient.ts` — Transport-agnostic API client
- `src/clients/transports/` — `httpTransport.ts`, `fetchTransport.ts`, `playwrightTransport.ts`
- `src/mocks/openMeteoMockServer.ts` — In-process Open-Meteo HTTP simulator & request spy (`:4010`)
- `src/mocks/fixtures/` — `geocodingFixtures.ts` (13 curated global/homonym locations) & `weatherFixtures.ts` (7 meteorological/marine profiles)
- `src/selftest/` — `harness.selftest.ts` (unit tests for contracts/mocks/transports) & `verifySpecFirstRed.ts` (CI red-state verifier)
- `src/support/` — `world.ts` (`ActivityTestWorld`), `hooks.ts` (simulator lifecycle + JSON trace attachments + transport disposal), `steps/*.ts`
