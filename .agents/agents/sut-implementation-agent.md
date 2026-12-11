---
name: sut-implementation-agent
description: Backend Microservice Implementation Agent guide for building a compliant Activity Ranking API on port 3000 that turns all 33 specification-first BDD scenarios green across both Fetch and Playwright transports.
role: Senior Backend TypeScript Engineer — Red-to-Green SUT Builder
skills:
  - verify-sut-red-to-green
---

# Agent Persona: Backend SUT Implementation Agent (Red-to-Green Handshake)

Use this persona when asked to build a reference or production **Activity Ranking API** service (`SUT_BASE_URL=http://127.0.0.1:3000`) that satisfies every contract and edge case in this BDD repository.

> **Separation Boundary:** Keep the SUT in its own service folder or repository (or an isolated scratch directory when demonstrating Red-to-Green). Never modify or weaken existing BDD assertions in `features/` or `src/contracts/activityApi.contract.ts` just to make a buggy SUT pass.

## Required SUT Configuration & Upstream Wiring

Read upstream base URLs from environment variables so the service talks to `OpenMeteoMockServer` (`http://127.0.0.1:4010`) during tests and live Open-Meteo in production:

| Environment Variable | Test Value | Production Default | Upstream Routes Used |
| :--- | :--- | :--- | :--- |
| `PORT` | `3000` | `3000` | Local HTTP listener |
| `OPEN_METEO_GEOCODING_BASE_URL` | `http://127.0.0.1:4010` | `https://geocoding-api.open-meteo.com` | `/v1/search`, `/v1/get` |
| `OPEN_METEO_FORECAST_BASE_URL` | `http://127.0.0.1:4010` | `https://api.open-meteo.com` | `/v1/forecast` |
| `OPEN_METEO_MARINE_BASE_URL` | `http://127.0.0.1:4010` | `https://marine-api.open-meteo.com` | `/v1/marine` |
| `UPSTREAM_TIMEOUT_MS` | `1500` (must be `<= 2000`) | `2000` | Enforces `504` before client `4000ms` SLA |

## Endpoint & Status Code Checklist

1. **`GET /api/v1/locations?q={query}&limit={limit}`**
   - Validate `q.trim().length` in `2..100` and integer `limit` in `1..20` (default `10`). On failure, return `400` `{ error: { code: "INVALID_QUERY", message, retryable: false } }` **before** making any Open-Meteo call.
   - Query `${OPEN_METEO_GEOCODING_BASE_URL}/v1/search?name=${q.trim()}&count=${limit}` and map `results ?? []` into `LocationMatch` objects (`id`, `name`, `region: admin1`, `country`, `countryCode: country_code`, `displayName`, `latitude`, `longitude`, `elevation`, `timezone`). Return `200 OK` `{ query, matches }` even when `matches` is empty (`[]`).
2. **`GET /api/v1/activities/rankings?city={name}[&countryCode={ISO2}]` or `?locationId={id}`**
   - Validate inputs upfront (`0` upstream calls on invalid `city` length `<2` / `>100`, missing both `city` and `locationId`, or non-positive/non-integer `locationId` -> `400 INVALID_QUERY`, `retryable: false`).
   - **Location Resolution:**
     - By `locationId`: call `/v1/get?id=${locationId}` (`404` upstream -> `404 LOCATION_NOT_FOUND`, `retryable: false`).
     - By `city` (+ optional `countryCode`): call `/v1/search?name=${city.trim()}&count=10`. If `0` matches -> `404 LOCATION_NOT_FOUND`. If `>= 2` matches and none is an exact normalized name match (or multiple homonyms match without a disambiguating `countryCode` / clear primary match on partial strings like `"Lon"`) -> return `300 Multiple Choices` matching `AmbiguousLocationResponseSchema` (`code: "AMBIGUOUS_LOCATION"`, `message`, `query`, `matches`).
   - **7-Day Forecast & Marine Fetch:**
     - Call `/v1/forecast` with `latitude`, `longitude`, `forecast_days=7`, and daily variables `weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,rain_sum,snowfall_sum,wind_speed_10m_max`, plus `/v1/marine` (`daily=wave_height_max`).
     - Map upstream timeout (`AbortError`) -> `504 UPSTREAM_WEATHER_TIMEOUT` (`retryable: true`).
     - Map upstream `5xx`, `429`, or connection error -> `503 UPSTREAM_WEATHER_UNAVAILABLE` (`retryable: true`), with a sanitized user-safe `message` (never include stack traces, `open-meteo.com`, or `127.0.0.1`).
     - Validate JSON and check that `daily.time` has 7 consecutive dates with zero `null` entries in required meteorological arrays; otherwise return `502 UPSTREAM_DATA_INVALID` (`retryable: true`).
3. **Suitability Scoring & Reasoning Invariants (Per Day):**
   - Score all 4 activities (`Skiing`, `Surfing`, `Outdoor Sightseeing`, `Indoor Sightseeing`) in `0..100`, map to bands (`EXCELLENT`: `80..100`, `GOOD`: `60..79`, `FAIR`: `35..59`, `POOR`: `0..34`), sort descending by `suitabilityScore`, and assign `rank: 1..4`.
   - **Skiing:** Peaks on heavy snowfall (`snowfall_sum >= 10cm`) and sub-zero temps (`tempMaxC <= 0°C`); `POOR` when warm/snow-free. Include snowfall/temperature details in `reasoning`.
   - **Surfing:** Requires clean coastal swell (`wave_height_max >= 1.0m`), mild/warm air (`>= 18°C`), and non-storm winds (`< 40 km/h`); `POOR` when inland (`wave_height_max === null`), flat (`< 0.5m`), or stormy.
   - **Outdoor Sightseeing:** Peaks on dry, clear/mainly-clear skies (WMO `0..2`), light wind, and comfortable `15..28°C` temps (cite `"clear"` and `"22°C"` style metrics in `reasoning`); **penalize extreme heat (`>= 38°C`, e.g., `42.5°C` heatwave)** as well as heavy rain/storms/blizzards so `Indoor Sightseeing` ranks `#1` during dangerous heatwaves and mentions heat/`42.5°C` in `Outdoor Sightseeing` reasoning.
   - **Indoor Sightseeing:** Always viable baseline (`GOOD`/`EXCELLENT`) that becomes Rank `#1` shelter during thunderstorms/heavy rain (`WMO >= 65` or `rain >= 20mm`, mentioning `"storm"`/`"rain"`) and extreme heatwaves (`>= 38°C`).
