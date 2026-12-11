---
name: author-bdd-scenario
description: Author or update declarative Gherkin scenarios in features/*.feature and bind TypeScript step definitions in src/support/steps/*.ts without duplicating steps or coupling to brittle scoring formulas.
---

# Skill: Author BDD Scenarios & Step Definitions

Use this skill whenever adding, refactoring, or reviewing Gherkin `.feature` scenarios or Cucumber TypeScript step definitions.

## 1. Choose the Right Feature File & Tags

| Feature File | Tag | Scope |
| :--- | :--- | :--- |
| `features/location_search.feature` | `@location-search` | Typeahead discovery (`GET /api/v1/locations`), homonyms, limit caps, whitespace/case/diacritic/punctuation normalization, and empty `matches: []` state. |
| `features/activity_ranking.feature` | `@activity-ranking` | 7-day suitability rankings (`GET /api/v1/activities/rankings`), `locationId` resolution, climate profiles, `42.5°C` heatwave trap, and multi-day weather shifts. |
| `features/error_and_resilience.feature` | `@resilience` | Input & parameter boundaries (`400`), unknown locations (`404`), partial ambiguity (`300`), and Open-Meteo `503`/`429`/timeout/`null`-datapoint faults. |

Add `@smoke` only to critical-path scenarios representing a distinct architectural capability.

## 2. Reuse the Existing Step Vocabulary Before Writing New Steps

Always inspect existing step expressions first so you never create near-duplicate regex/Cucumber expressions:

### Upstream Setup (`Given`)
- `Given the Open-Meteo geocoding service is available` (`location.steps.ts`)
- `Given the Open-Meteo geocoding and weather services are available` (`ranking.steps.ts`)
- `Given Open-Meteo forecasts {string} weather for {string}` (`ranking.steps.ts` — accepts any `WeatherProfileName`)
- `Given Open-Meteo responds with HTTP {int} and reason {string}` (`resilience.steps.ts`)
- `Given Open-Meteo delays responses by {int} milliseconds` (`resilience.steps.ts`)

### API Actions (`When`)
- `When I search for locations matching {string}` (`location.steps.ts`)
- `When I search for locations matching {string} with a limit of {int}` (`location.steps.ts`)
- `When I select the location match for {string} in country {string}` (`ranking.steps.ts`)
- `When I request 7-day activity rankings for city {string}` (`ranking.steps.ts`)
- `When I request 7-day activity rankings for city {string} in country {string}` (`ranking.steps.ts`)
- `When I request 7-day activity rankings for the selected location identifier` (`ranking.steps.ts`)
- `When I request 7-day activity rankings with raw locationId {string}` (`resilience.steps.ts`)

### Contract, Ordering & Spy Assertions (`Then`)
- `Then the location search response status should be {int}`
- `Then the location search response should conform to the LocationSearchResponse contract`
- `Then the top location match should be {string} in country {string}`
- `Then the activity ranking response status should be {int}`
- `Then the activity ranking response should conform to the ActivityRankingResponse contract`
- `Then Open-Meteo should have been queried for a 7-day forecast near latitude {float} and longitude {float}`
- `Then on every forecast day {string} should be ranked {int}` (also `... with band {string}` and `... or higher`)
- `Then on every forecast day {string} should have a lower suitability score than {string}`
- `Then the reasoning for {string} on day {int} should reference {string}` (also `... and {string}` / `... or {string}`)
- `Then on day {int} {string} should be ranked {int}`
- `Then {string} suitability score on day {int} should exceed its suitability score on day {int}`
- `Then the ambiguity response status should be {int}`
- `Then the error response status should be {int}`
- `Then the error response should have code {string} with retryable {string}`
- `Then no upstream requests should have been sent to Open-Meteo`
- `Then the error message should not leak stack traces or internal upstream hostnames`

## 3. Rules for Writing New Step Definitions

1. **Type `this` Explicitly:** Every Cucumber step function must use regular `function (this: ActivityTestWorld, ...)` syntax (never arrow functions `() => {}`, which break Cucumber `World` binding).
2. **Use `ActivityTestWorld` Helpers:**
   - Call `this.assertHttpStatus(expectedStatus, 'ContractName')` first—this automatically formats `[SPEC-FIRST RED STATE]` diagnostics when the SUT is absent and verifies `Content-Type: application/json`.
   - Call `this.parseContract(ZodSchema, 'ZodSchemaName')` to get a strongly typed payload instead of casting `this.lastResponse.jsonBody as any`.
3. **Respect `noUncheckedIndexedAccess: true`:** Array indexing (`dailyRankings[dayNumber - 1]`) returns `T | undefined`; assert `expect(day).toBeDefined()` before reading properties.

## 4. Verification Gate

```bash
npm run typecheck
npm run dry-run
npm run test:smoke
npm run test:playwright:smoke
```
