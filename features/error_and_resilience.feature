@resilience
Feature: Input Validation, Location Ambiguity, and Open-Meteo Fault Resilience
  As a frontend application consuming the Activity Ranking API
  I want predictable error contracts, ambiguity prompts, and fast upstream failure handling
  So that users receive actionable feedback instead of broken screens or hanging spinners

  Rule: Invalid, unknown, or ambiguous inputs fail fast with structured error codes

    Scenario: Whitespace-only city input is rejected with 400 Bad Request before calling Open-Meteo
      Given the Open-Meteo geocoding and weather services are available
      When I request 7-day activity rankings for city "   "
      Then the error response status should be 400
      And the error response should have code "INVALID_QUERY" with retryable "false"
      And no upstream requests should have been sent to Open-Meteo

    Scenario Outline: Empty or single-character location queries are rejected before calling Open-Meteo
      Given the Open-Meteo geocoding and weather services are available
      When I request 7-day activity rankings for city "<invalidCity>"
      Then the error response status should be 400
      And the error response should have code "INVALID_QUERY" with retryable "false"
      And no upstream requests should have been sent to Open-Meteo

      Examples:
        | invalidCity |
        |             |
        | A           |

    Scenario: Single-character partial search query is rejected with 400 Bad Request
      Given the Open-Meteo geocoding service is available
      When I search for locations matching "L"
      Then the error response status should be 400
      And the error response should have code "INVALID_QUERY" with retryable "false"
      And no upstream requests should have been sent to Open-Meteo

    Scenario Outline: Out-of-range result limit values on location search are rejected with 400 Bad Request
      Given the Open-Meteo geocoding service is available
      When I search for locations matching "Lon" with a limit of <invalidLimit>
      Then the error response status should be 400
      And the error response should have code "INVALID_QUERY" with retryable "false"
      And no upstream requests should have been sent to Open-Meteo

      Examples:
        | invalidLimit |
        | 0            |
        | -5           |
        | 500          |

    Scenario Outline: Malformed or non-positive locationId parameters are rejected with 400 Bad Request
      Given the Open-Meteo geocoding and weather services are available
      When I request 7-day activity rankings with raw locationId "<invalidLocationId>"
      Then the error response status should be 400
      And the error response should have code "INVALID_QUERY" with retryable "false"
      And no upstream requests should have been sent to Open-Meteo

      Examples:
        | invalidLocationId |
        | invalid-id        |
        | -42               |

    @smoke
    Scenario: Unknown city on activity rankings returns 404 Not Found with LOCATION_NOT_FOUND
      Given the Open-Meteo geocoding and weather services are available
      When I request 7-day activity rankings for city "AtlantisNowhere999"
      Then the error response status should be 404
      And the error response should have code "LOCATION_NOT_FOUND" with retryable "false"

    Scenario: Ambiguous partial city name on activity rankings returns 300 Multiple Choices with candidates
      Given the Open-Meteo geocoding and weather services are available
      When I request 7-day activity rankings for city "Lon"
      Then the ambiguity response status should be 300
      And the ambiguity response should conform to the AmbiguousLocationResponse contract with at least 2 candidate matches

  Rule: Upstream Open-Meteo outages, timeouts, and malformed payloads degrade safely

    @smoke
    Scenario: Open-Meteo 503 outage returns a retryable 503 upstream error without leaking internal details
      Given Open-Meteo responds with HTTP 503 and reason "Upstream weather model maintenance"
      When I request 7-day activity rankings for city "Rome"
      Then the error response status should be 503
      And the error response should have code "UPSTREAM_WEATHER_UNAVAILABLE" with retryable "true"
      And the error message should not leak stack traces or internal upstream hostnames

    Scenario: Open-Meteo 429 rate limiting returns a retryable 503 upstream error without leaking internal details
      Given Open-Meteo responds with HTTP 429 and reason "Daily API request limit exceeded"
      When I request 7-day activity rankings for city "Rome"
      Then the error response status should be 503
      And the error response should have code "UPSTREAM_WEATHER_UNAVAILABLE" with retryable "true"
      And the error message should not leak stack traces or internal upstream hostnames

    Scenario: Open-Meteo forecast timeout returns 504 Gateway Timeout within the frontend SLA budget
      Given Open-Meteo delays responses by 2500 milliseconds
      When I request 7-day activity rankings for city "Rome"
      Then the error response status should be 504
      And the error response should have code "UPSTREAM_WEATHER_TIMEOUT" with retryable "true"

    Scenario: Open-Meteo null daily weather datapoints are rejected safely with 502 Bad Gateway
      Given Open-Meteo forecasts "null-corrupted-datapoints" weather for "Rome"
      When I request 7-day activity rankings for city "Rome"
      Then the error response status should be 502
      And the error response should have code "UPSTREAM_DATA_INVALID" with retryable "true"
