import { Given, Then, When } from '@cucumber/cucumber';
import { expect } from 'expect';
import {
  ActivityName,
  ActivityNameSchema,
  ActivityRankingResponseSchema,
  CANONICAL_ACTIVITIES,
  LocationSearchResponseSchema,
  SuitabilityBand,
  SuitabilityBandSchema,
} from '../../contracts/activityApi.contract';
import { WeatherProfileName } from '../../mocks/fixtures/weatherFixtures';
import { ActivityTestWorld } from '../world';

const VALID_PROFILES = new Set<WeatherProfileName>([
  'alpine-heavy-snow',
  'coastal-surf-swell',
  'mild-clear-sightseeing',
  'severe-storm-washout',
  'extreme-desert-heatwave',
  'shifting-7day-front',
  'null-corrupted-datapoints',
]);

function assertWeatherProfile(raw: string): WeatherProfileName {
  if (!VALID_PROFILES.has(raw as WeatherProfileName)) {
    throw new Error(`Unknown test weather profile '${raw}'`);
  }
  return raw as WeatherProfileName;
}

function assertActivityName(raw: string): ActivityName {
  return ActivityNameSchema.parse(raw);
}

function assertSuitabilityBand(raw: string): SuitabilityBand {
  return SuitabilityBandSchema.parse(raw);
}

Given(
  'the Open-Meteo geocoding and weather services are available',
  function (this: ActivityTestWorld) {
    this.openMeteoMock.setFaultMode({ kind: 'none' });
  }
);

Given(
  'Open-Meteo forecasts {string} weather for {string}',
  function (this: ActivityTestWorld, profileName: string, cityName: string) {
    const profile = assertWeatherProfile(profileName);
    this.openMeteoMock.setWeatherProfileForCity(cityName, profile);
  }
);

When(
  'I request 7-day activity rankings for city {string}',
  async function (this: ActivityTestWorld, cityName: string) {
    this.lastResponse = await this.apiClient.getActivityRankings({ city: cityName });
  }
);

When(
  'I request 7-day activity rankings for city {string} in country {string}',
  async function (
    this: ActivityTestWorld,
    cityName: string,
    countryCode: string
  ) {
    this.lastResponse = await this.apiClient.getActivityRankings({
      city: cityName,
      countryCode,
    });
  }
);

When(
  'I select the location match for {string} in country {string}',
  function (this: ActivityTestWorld, cityName: string, countryCode: string) {
    this.assertHttpStatus(200, 'LocationSearchResponse');
    const searchPayload = this.parseContract(
      LocationSearchResponseSchema,
      'LocationSearchResponseSchema'
    );
    const chosen = searchPayload.matches.find(
      (m) => m.name === cityName && m.countryCode === countryCode
    );
    expect(chosen).toBeDefined();
    this.selectedLocationId = chosen!.id;
  }
);

When(
  'I request 7-day activity rankings for the selected location identifier',
  async function (this: ActivityTestWorld) {
    if (this.selectedLocationId === null) {
      throw new Error('No location identifier was selected in a prior step');
    }
    this.lastResponse = await this.apiClient.getActivityRankings({
      locationId: this.selectedLocationId,
    });
  }
);

Then(
  'the activity ranking response status should be {int}',
  function (this: ActivityTestWorld, expectedStatus: number) {
    this.assertHttpStatus(expectedStatus, 'ActivityRankingResponse');
  }
);

Then(
  'the activity ranking response should conform to the ActivityRankingResponse contract',
  function (this: ActivityTestWorld) {
    const payload = this.parseContract(
      ActivityRankingResponseSchema,
      'ActivityRankingResponseSchema'
    );
    expect(payload.dailyRankings).toHaveLength(7);
  }
);

Then(
  'Open-Meteo should have been queried for a 7-day forecast near latitude {float} and longitude {float}',
  function (
    this: ActivityTestWorld,
    expectedLat: number,
    expectedLon: number
  ) {
    const forecastCalls = this.openMeteoMock
      .getRecordedRequests()
      .filter((req) => req.pathname === '/v1/forecast');
    expect(forecastCalls.length).toBeGreaterThanOrEqual(1);

    const matchingCall = forecastCalls.find((call) => {
      const lat = Number.parseFloat(call.query.latitude ?? '');
      const lon = Number.parseFloat(call.query.longitude ?? '');
      return (
        !Number.isNaN(lat) &&
        !Number.isNaN(lon) &&
        Math.abs(lat - expectedLat) < 0.25 &&
        Math.abs(lon - expectedLon) < 0.25
      );
    });
    expect(matchingCall).toBeDefined();
  }
);

Then(
  'the resolved location should be {string} in country {string}',
  function (
    this: ActivityTestWorld,
    expectedCity: string,
    expectedCountryCode: string
  ) {
    const payload = this.parseContract(
      ActivityRankingResponseSchema,
      'ActivityRankingResponseSchema'
    );
    expect(payload.location.name).toContain(expectedCity);
    expect(payload.location.countryCode).toBe(expectedCountryCode);
  }
);

Then(
  'the forecast should cover 7 consecutive days',
  function (this: ActivityTestWorld) {
    const payload = this.parseContract(
      ActivityRankingResponseSchema,
      'ActivityRankingResponseSchema'
    );
    expect(payload.forecastDays).toBe(7);
    expect(payload.dailyRankings).toHaveLength(7);
  }
);

Then(
  'every forecast day should include all 4 canonical activities ranked 1 to 4 by descending suitability score',
  function (this: ActivityTestWorld) {
    const payload = this.parseContract(
      ActivityRankingResponseSchema,
      'ActivityRankingResponseSchema'
    );

    for (const day of payload.dailyRankings) {
      const names = day.activities.map((a) => a.activity).slice().sort();
      expect(names).toEqual([...CANONICAL_ACTIVITIES].sort());

      const ranks = day.activities.map((a) => a.rank);
      expect(ranks).toEqual([1, 2, 3, 4]);

      for (let i = 1; i < day.activities.length; i += 1) {
        const prev = day.activities[i - 1]!;
        const curr = day.activities[i]!;
        expect(prev.suitabilityScore).toBeGreaterThanOrEqual(curr.suitabilityScore);
      }
    }
  }
);

Then(
  'every ranked activity entry should include a date, activity name, suitability score, suitability band, and weather reasoning',
  function (this: ActivityTestWorld) {
    const payload = this.parseContract(
      ActivityRankingResponseSchema,
      'ActivityRankingResponseSchema'
    );

    for (const day of payload.dailyRankings) {
      for (const entry of day.activities) {
        expect(entry.date).toBe(day.date);
        expect(CANONICAL_ACTIVITIES).toContain(entry.activity);
        expect(entry.suitabilityScore).toBeGreaterThanOrEqual(0);
        expect(entry.suitabilityScore).toBeLessThanOrEqual(100);
        expect(entry.reasoning.trim().length).toBeGreaterThanOrEqual(5);
      }
    }
  }
);

Then(
  'on every forecast day {string} should be ranked {int} with band {string}',
  function (
    this: ActivityTestWorld,
    rawActivity: string,
    expectedRank: number,
    rawBand: string
  ) {
    const activity = assertActivityName(rawActivity);
    const expectedBand = assertSuitabilityBand(rawBand);
    const payload = this.parseContract(
      ActivityRankingResponseSchema,
      'ActivityRankingResponseSchema'
    );

    for (const day of payload.dailyRankings) {
      const entry = day.activities.find((a) => a.activity === activity);
      expect(entry).toBeDefined();
      expect(entry?.rank).toBe(expectedRank);
      expect(entry?.suitabilityBand).toBe(expectedBand);
    }
  }
);

Then(
  'on every forecast day {string} should be ranked {int}',
  function (
    this: ActivityTestWorld,
    rawActivity: string,
    expectedRank: number
  ) {
    const activity = assertActivityName(rawActivity);
    const payload = this.parseContract(
      ActivityRankingResponseSchema,
      'ActivityRankingResponseSchema'
    );

    for (const day of payload.dailyRankings) {
      const entry = day.activities.find((a) => a.activity === activity);
      expect(entry).toBeDefined();
      expect(entry?.rank).toBe(expectedRank);
    }
  }
);

Then(
  'on every forecast day {string} should be ranked {int} or higher',
  function (
    this: ActivityTestWorld,
    rawActivity: string,
    maxRankNumber: number
  ) {
    const activity = assertActivityName(rawActivity);
    const payload = this.parseContract(
      ActivityRankingResponseSchema,
      'ActivityRankingResponseSchema'
    );

    for (const day of payload.dailyRankings) {
      const entry = day.activities.find((a) => a.activity === activity);
      expect(entry).toBeDefined();
      expect(entry!.rank).toBeLessThanOrEqual(maxRankNumber);
    }
  }
);

Then(
  'on every forecast day {string} should have band {string}',
  function (this: ActivityTestWorld, rawActivity: string, rawBand: string) {
    const activity = assertActivityName(rawActivity);
    const expectedBand = assertSuitabilityBand(rawBand);
    const payload = this.parseContract(
      ActivityRankingResponseSchema,
      'ActivityRankingResponseSchema'
    );

    for (const day of payload.dailyRankings) {
      const entry = day.activities.find((a) => a.activity === activity);
      expect(entry).toBeDefined();
      expect(entry?.suitabilityBand).toBe(expectedBand);
    }
  }
);

Then(
  'on every forecast day {string} should have a lower suitability score than {string}',
  function (
    this: ActivityTestWorld,
    lowerActivityRaw: string,
    higherActivityRaw: string
  ) {
    const lowerActivity = assertActivityName(lowerActivityRaw);
    const higherActivity = assertActivityName(higherActivityRaw);
    const payload = this.parseContract(
      ActivityRankingResponseSchema,
      'ActivityRankingResponseSchema'
    );

    for (const day of payload.dailyRankings) {
      const lower = day.activities.find((a) => a.activity === lowerActivity);
      const higher = day.activities.find((a) => a.activity === higherActivity);
      expect(lower).toBeDefined();
      expect(higher).toBeDefined();
      expect(lower!.suitabilityScore).toBeLessThan(higher!.suitabilityScore);
    }
  }
);

Then(
  'the reasoning for {string} on day {int} should reference {string}',
  function (
    this: ActivityTestWorld,
    rawActivity: string,
    dayNumber: number,
    keyword: string
  ) {
    const activity = assertActivityName(rawActivity);
    const payload = this.parseContract(
      ActivityRankingResponseSchema,
      'ActivityRankingResponseSchema'
    );
    const day = payload.dailyRankings[dayNumber - 1];
    expect(day).toBeDefined();
    const entry = day!.activities.find((a) => a.activity === activity);
    expect(entry).toBeDefined();
    expect(entry!.reasoning.toLowerCase()).toContain(keyword.toLowerCase());
  }
);

Then(
  'the reasoning for {string} on day {int} should reference {string} and {string}',
  function (
    this: ActivityTestWorld,
    rawActivity: string,
    dayNumber: number,
    firstKeyword: string,
    secondKeyword: string
  ) {
    const activity = assertActivityName(rawActivity);
    const payload = this.parseContract(
      ActivityRankingResponseSchema,
      'ActivityRankingResponseSchema'
    );
    const day = payload.dailyRankings[dayNumber - 1];
    expect(day).toBeDefined();
    const entry = day!.activities.find((a) => a.activity === activity);
    expect(entry).toBeDefined();
    expect(entry!.reasoning.toLowerCase()).toContain(firstKeyword.toLowerCase());
    expect(entry!.reasoning.toLowerCase()).toContain(secondKeyword.toLowerCase());
  }
);

Then(
  'the reasoning for {string} on day {int} should reference {string} or {string}',
  function (
    this: ActivityTestWorld,
    rawActivity: string,
    dayNumber: number,
    firstKeyword: string,
    secondKeyword: string
  ) {
    const activity = assertActivityName(rawActivity);
    const payload = this.parseContract(
      ActivityRankingResponseSchema,
      'ActivityRankingResponseSchema'
    );
    const day = payload.dailyRankings[dayNumber - 1];
    expect(day).toBeDefined();
    const entry = day!.activities.find((a) => a.activity === activity);
    expect(entry).toBeDefined();
    const lowerReasoning = entry!.reasoning.toLowerCase();
    const matchesEither =
      lowerReasoning.includes(firstKeyword.toLowerCase()) ||
      lowerReasoning.includes(secondKeyword.toLowerCase());
    expect(matchesEither).toBe(true);
  }
);

Then(
  'on day {int} {string} should be ranked {int}',
  function (
    this: ActivityTestWorld,
    dayNumber: number,
    rawActivity: string,
    expectedRank: number
  ) {
    const activity = assertActivityName(rawActivity);
    const payload = this.parseContract(
      ActivityRankingResponseSchema,
      'ActivityRankingResponseSchema'
    );
    const day = payload.dailyRankings[dayNumber - 1];
    expect(day).toBeDefined();
    const entry = day!.activities.find((a) => a.activity === activity);
    expect(entry?.rank).toBe(expectedRank);
  }
);

Then(
  '{string} suitability score on day {int} should exceed its suitability score on day {int}',
  function (
    this: ActivityTestWorld,
    rawActivity: string,
    higherDayNumber: number,
    lowerDayNumber: number
  ) {
    const activity = assertActivityName(rawActivity);
    const payload = this.parseContract(
      ActivityRankingResponseSchema,
      'ActivityRankingResponseSchema'
    );
    const higherDay = payload.dailyRankings[higherDayNumber - 1];
    const lowerDay = payload.dailyRankings[lowerDayNumber - 1];
    expect(higherDay).toBeDefined();
    expect(lowerDay).toBeDefined();

    const higherScore = higherDay!.activities.find(
      (a) => a.activity === activity
    )?.suitabilityScore;
    const lowerScore = lowerDay!.activities.find(
      (a) => a.activity === activity
    )?.suitabilityScore;
    expect(higherScore).toBeDefined();
    expect(lowerScore).toBeDefined();
    expect(higherScore!).toBeGreaterThan(lowerScore!);
  }
);
