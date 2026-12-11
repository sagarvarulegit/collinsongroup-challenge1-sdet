---
name: extend-open-meteo-simulator
description: Add cities to the Open-Meteo geocoding catalog, define deterministic 7-day meteorological and marine wave profiles, or introduce new upstream wire-level fault modes on port 4010.
---

# Skill: Extend the In-Process Open-Meteo HTTP Simulator

Use this skill whenever a scenario requires a new destination city, a new 7-day weather/wave regime, or a new upstream fault condition in `src/mocks/`.

## 1. Adding a City or Town to Geocoding (`src/mocks/fixtures/geocodingFixtures.ts`)

Append an `OpenMeteoGeocodingResult` entry to `GEOCODING_CATALOG`:
- Use realistic GeoNames integer `id`, `latitude`, `longitude`, `elevation`, ISO-2 `country_code`, `country`, `admin1` (region/state), IANA `timezone`, `population` (used for descending relevance sort in `searchGeocodingCatalog`), and `coastal: boolean`.
- Check homonym impacts: if the new city shares a 3-letter prefix with existing test queries (such as `"Lon"` or `"Par"`), run `npm run dry-run` and verify existing `location_search.feature` expectations (e.g., `limit` or top-match population sort) remain intact.

## 2. Adding a 7-Day Weather & Marine Profile

Touch **two** files in lockstep so TypeScript union types and runtime step guards both recognize the profile:

1. **`src/mocks/fixtures/weatherFixtures.ts`**:
   - Add the new kebab-case literal to `export type WeatherProfileName`.
   - If uniform across all 7 days, add a `DailyWeatherSnapshot` entry to `UNIFORM_PROFILES` (`weatherCode` using official WMO codes `0..99`, `tempMaxC`, `tempMinC`, `precipitationMm`, `rainMm`, `snowfallCm`, `windMaxKmh`, and `waveHeightMaxM`—use `null` for inland cities or `number` in meters for coastal locations).
   - If multi-day varying, branch inside `resolveDailySnapshots(profile)` returning an array of exactly `7` `DailyWeatherSnapshot` items.
2. **`src/support/steps/ranking.steps.ts`**:
   - Register the new profile literal inside `VALID_PROFILES` so `Given Open-Meteo forecasts "<profile>" weather for "<city>"` accepts it at runtime.

### How Coordinate-to-Profile Resolution Works
`OpenMeteoMockServer.resolveProfileForCoordinates(lat, lon)` matches incoming `/v1/forecast` and `/v1/marine` coordinates within `+-0.25` degrees against `GEOCODING_CATALOG` so city-specific overrides (`setWeatherProfileForCity`) resolve accurately even when multiple cities are queried in one scenario.

## 3. Adding an Upstream Fault Mode (`src/mocks/openMeteoMockServer.ts`)

1. Extend the discriminated union `UpstreamFaultMode` (specify `target?: 'all' | 'forecast' | 'geocoding'`).
2. Update `currentStateSummary` so `[SPEC-FIRST RED STATE]` and JSON failure attachments describe the active fault clearly.
3. Handle the fault inside `handleRequest()` under `if (this.shouldApplyFault(parsedUrl.pathname))`.
   - **Timer Hygiene:** Any artificial delay MUST call `timer.unref()` and listen to `res.once('close', ...)` so aborted SUT connections never leak active timers.
4. Bind a declarative `Given` step in `src/support/steps/resilience.steps.ts`.

## 4. Verification Gate

```bash
npm run typecheck
npm run dry-run
npm run test:resilience
```
