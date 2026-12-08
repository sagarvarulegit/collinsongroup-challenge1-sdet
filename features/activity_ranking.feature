@activity-ranking
Feature: 7-Day Weather-Based Activity Suitability Ranking
  As a user planning activities in a city or town
  I want to receive a 7-day ranked list of Skiing, Surfing, Outdoor Sightseeing, and Indoor Sightseeing
  So that I can pick the most suitable activity each day and understand the weather reasoning behind it

  Background:
    Given the Open-Meteo geocoding and weather services are available

  Rule: Every 7-day ranking response provides complete, frontend-ready daily activity data

    @smoke
    Scenario: Valid city request returns 7 consecutive days with all four activities ranked and explained
      Given Open-Meteo forecasts "mild-clear-sightseeing" weather for "Rome"
      When I request 7-day activity rankings for city "Rome"
      Then the activity ranking response status should be 200
      And the activity ranking response should conform to the ActivityRankingResponse contract
      And Open-Meteo should have been queried for a 7-day forecast near latitude 41.89 and longitude 12.51
      And the resolved location should be "Rome" in country "IT"
      And the forecast should cover 7 consecutive days
      And every forecast day should include all 4 canonical activities ranked 1 to 4 by descending suitability score
      And every ranked activity entry should include a date, activity name, suitability score, suitability band, and weather reasoning

    Scenario: Requesting rankings by a selected location identifier resolves homonym cities unambiguously
      Given Open-Meteo forecasts "alpine-heavy-snow" weather for "London"
      When I search for locations matching "Lon"
      And I select the location match for "London" in country "CA"
      And I request 7-day activity rankings for the selected location identifier
      Then the activity ranking response status should be 200
      And the activity ranking response should conform to the ActivityRankingResponse contract
      And the resolved location should be "London" in country "CA"

  Rule: Activity rankings adapt accurately to distinct meteorological conditions

    @smoke
    Scenario: Heavy alpine snowfall and sub-zero temperatures rank Skiing first
      Given Open-Meteo forecasts "alpine-heavy-snow" weather for "Chamonix"
      When I request 7-day activity rankings for city "Chamonix"
      Then the activity ranking response status should be 200
      And the activity ranking response should conform to the ActivityRankingResponse contract
      And on every forecast day "Skiing" should be ranked 1 with band "EXCELLENT"
      And the reasoning for "Skiing" on day 1 should reference "snow"
      And on every forecast day "Surfing" should have a lower suitability score than "Skiing"

    @smoke
    Scenario: Clean coastal swell and warm clear weather rank Surfing first
      Given Open-Meteo forecasts "coastal-surf-swell" weather for "Newquay"
      When I request 7-day activity rankings for city "Newquay"
      Then the activity ranking response status should be 200
      And the activity ranking response should conform to the ActivityRankingResponse contract
      And on every forecast day "Surfing" should be ranked 1
      And on every forecast day "Outdoor Sightseeing" should be ranked 2 or higher
      And on every forecast day "Skiing" should be ranked 4 with band "POOR"

    Scenario: Mild temperatures, clear skies, and dry inland conditions rank Outdoor Sightseeing first
      Given Open-Meteo forecasts "mild-clear-sightseeing" weather for "Rome"
      When I request 7-day activity rankings for city "Rome"
      Then the activity ranking response status should be 200
      And the activity ranking response should conform to the ActivityRankingResponse contract
      And on every forecast day "Outdoor Sightseeing" should be ranked 1 with band "EXCELLENT"
      And the reasoning for "Outdoor Sightseeing" on day 1 should reference "clear" and "22°C"

    Scenario: Severe thunderstorms, heavy rain, and gale-force winds rank Indoor Sightseeing first
      Given Open-Meteo forecasts "severe-storm-washout" weather for "London"
      When I request 7-day activity rankings for city "London" in country "GB"
      Then the activity ranking response status should be 200
      And the activity ranking response should conform to the ActivityRankingResponse contract
      And on every forecast day "Indoor Sightseeing" should be ranked 1
      And on every forecast day "Outdoor Sightseeing" should have band "POOR"
      And the reasoning for "Indoor Sightseeing" on day 1 should reference "rain" or "storm"

    Scenario: Extreme desert heatwave with clear dry skies ranks Indoor Sightseeing above Outdoor Sightseeing
      Given Open-Meteo forecasts "extreme-desert-heatwave" weather for "Dubai"
      When I request 7-day activity rankings for city "Dubai"
      Then the activity ranking response status should be 200
      And the activity ranking response should conform to the ActivityRankingResponse contract
      And on every forecast day "Indoor Sightseeing" should be ranked 1
      And on every forecast day "Outdoor Sightseeing" should have a lower suitability score than "Indoor Sightseeing"
      And the reasoning for "Outdoor Sightseeing" on day 1 should reference "heat" or "42"

  Rule: Multi-day weather transitions differentiate suitability across days of the week

    Scenario: Shifting 7-day weather front updates daily winners and cross-day activity scores
      Given Open-Meteo forecasts "shifting-7day-front" weather for "Chamonix"
      When I request 7-day activity rankings for city "Chamonix"
      Then the activity ranking response status should be 200
      And the activity ranking response should conform to the ActivityRankingResponse contract
      And on day 1 "Skiing" should be ranked 1
      And on day 3 "Indoor Sightseeing" should be ranked 1
      And on day 6 "Outdoor Sightseeing" should be ranked 1
      And "Skiing" suitability score on day 1 should exceed its suitability score on day 6
      And "Outdoor Sightseeing" suitability score on day 6 should exceed its suitability score on day 3
