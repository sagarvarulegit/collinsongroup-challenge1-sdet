import { DataTable, Given, Then, When } from '@cucumber/cucumber';
import { expect } from 'expect';
import { LocationSearchResponseSchema } from '../../contracts/activityApi.contract';
import { ActivityTestWorld } from '../world';

Given(
  'the Open-Meteo geocoding service is available',
  function (this: ActivityTestWorld) {
    this.openMeteoMock.setFaultMode({ kind: 'none' });
  }
);

When(
  'I search for locations matching {string}',
  async function (this: ActivityTestWorld, query: string) {
    this.lastResponse = await this.apiClient.searchLocations({ q: query });
  }
);

When(
  'I search for locations matching {string} with a limit of {int}',
  async function (this: ActivityTestWorld, query: string, limit: number) {
    this.lastResponse = await this.apiClient.searchLocations({ q: query, limit });
  }
);

Then(
  'the location search response status should be {int}',
  function (this: ActivityTestWorld, expectedStatus: number) {
    this.assertHttpStatus(expectedStatus, 'LocationSearchResponse');
  }
);

Then(
  'the location search response should conform to the LocationSearchResponse contract',
  function (this: ActivityTestWorld) {
    const payload = this.parseContract(
      LocationSearchResponseSchema,
      'LocationSearchResponseSchema'
    );
    expect(Array.isArray(payload.matches)).toBe(true);
  }
);

Then(
  'the location matches should include:',
  function (this: ActivityTestWorld, dataTable: DataTable) {
    const payload = this.parseContract(
      LocationSearchResponseSchema,
      'LocationSearchResponseSchema'
    );
    const expectedRows = dataTable.hashes();

    for (const row of expectedRows) {
      const found = payload.matches.find(
        (m) =>
          m.name === row.name &&
          m.countryCode === row.countryCode &&
          m.country === row.country &&
          m.region === row.region &&
          m.timezone === row.timezone
      );
      expect(found).toBeDefined();
    }
  }
);

Then(
  'the location matches should contain distinct identifiers for {string} in countries {string}',
  function (this: ActivityTestWorld, cityName: string, countriesCsv: string) {
    const payload = this.parseContract(
      LocationSearchResponseSchema,
      'LocationSearchResponseSchema'
    );
    const expectedCountryCodes = countriesCsv.split(',').map((c) => c.trim());
    const ids = new Set<number>();

    for (const code of expectedCountryCodes) {
      const match = payload.matches.find(
        (m) => m.name === cityName && m.countryCode === code
      );
      expect(match).toBeDefined();
      if (match) {
        ids.add(match.id);
      }
    }

    expect(ids.size).toBe(expectedCountryCodes.length);
  }
);

Then(
  'the location search response should return at most {int} matches',
  function (this: ActivityTestWorld, maxMatches: number) {
    const payload = this.parseContract(
      LocationSearchResponseSchema,
      'LocationSearchResponseSchema'
    );
    expect(payload.matches.length).toBeGreaterThan(0);
    expect(payload.matches.length).toBeLessThanOrEqual(maxMatches);
  }
);

Then(
  'the top location match should be {string} in country {string}',
  function (
    this: ActivityTestWorld,
    expectedCity: string,
    expectedCountryCode: string
  ) {
    const payload = this.parseContract(
      LocationSearchResponseSchema,
      'LocationSearchResponseSchema'
    );
    expect(payload.matches.length).toBeGreaterThan(0);
    const first = payload.matches[0];
    expect(first?.name).toBe(expectedCity);
    expect(first?.countryCode).toBe(expectedCountryCode);
  }
);

Then(
  'the location search response should contain {int} matches',
  function (this: ActivityTestWorld, expectedCount: number) {
    const payload = this.parseContract(
      LocationSearchResponseSchema,
      'LocationSearchResponseSchema'
    );
    expect(payload.matches).toHaveLength(expectedCount);
  }
);
