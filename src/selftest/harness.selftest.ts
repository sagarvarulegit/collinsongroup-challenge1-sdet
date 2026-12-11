import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { createHttpTransport } from '../clients/activityApiClient';
import {
  ActivityRankingResponseSchema,
  AmbiguousLocationResponseSchema,
  ApiErrorResponseSchema,
  LocationSearchResponseSchema,
} from '../contracts/activityApi.contract';
import { buildNextSevenIsoDates } from '../mocks/fixtures/weatherFixtures';
import { OpenMeteoMockServer } from '../mocks/openMeteoMockServer';

function buildValidRankingPayload() {
  const dates = buildNextSevenIsoDates('2026-12-09');
  return {
    location: {
      id: 3027301,
      name: 'Chamonix-Mont-Blanc',
      region: 'Auvergne-Rhône-Alpes',
      country: 'France',
      countryCode: 'FR',
      displayName: 'Chamonix-Mont-Blanc, Auvergne-Rhône-Alpes, France',
      latitude: 45.92375,
      longitude: 6.86933,
      elevation: 1035,
      timezone: 'Europe/Paris',
    },
    generatedAt: '2026-12-09T08:00:00Z',
    forecastDays: 7 as const,
    dailyRankings: dates.map((date) => ({
      date,
      activities: [
        {
          date,
          activity: 'Skiing' as const,
          rank: 1,
          suitabilityScore: 95,
          suitabilityBand: 'EXCELLENT' as const,
          reasoning: 'Heavy alpine snowfall (18.5cm) with sub-zero air (-3.5°C)',
        },
        {
          date,
          activity: 'Indoor Sightseeing' as const,
          rank: 2,
          suitabilityScore: 76,
          suitabilityBand: 'GOOD' as const,
          reasoning: 'Warm indoor museums provide shelter from sub-zero snow conditions',
        },
        {
          date,
          activity: 'Outdoor Sightseeing' as const,
          rank: 3,
          suitabilityScore: 22,
          suitabilityBand: 'POOR' as const,
          reasoning: 'Heavy snow accumulation limits outdoor walking comfort',
        },
        {
          date,
          activity: 'Surfing' as const,
          rank: 4,
          suitabilityScore: 5,
          suitabilityBand: 'POOR' as const,
          reasoning: 'Inland alpine destination with no ocean swell and freezing temperatures',
        },
      ],
    })),
  };
}

describe('Zod v4 Contract Schemas (activityApi.contract.ts)', () => {
  it('accepts a valid 7-day ActivityRankingResponse payload', () => {
    const payload = buildValidRankingPayload();
    const parsed = ActivityRankingResponseSchema.safeParse(payload);
    assert.equal(parsed.success, true);
  });

  it('rejects non-consecutive calendar dates across the 7-day horizon', () => {
    const payload = buildValidRankingPayload();
    const skippedDay = payload.dailyRankings[3]!;
    skippedDay.date = '2026-12-20';
    for (const act of skippedDay.activities) {
      act.date = '2026-12-20';
    }

    const parsed = ActivityRankingResponseSchema.safeParse(payload);
    assert.equal(parsed.success, false);
    assert.match(parsed.error.message, /consecutive calendar dates/);
  });

  it('rejects activities whose suitabilityScore order contradicts rank 1..4', () => {
    const payload = buildValidRankingPayload();
    // Rank 2 given a higher score (99) than Rank 1 (95)
    payload.dailyRankings[0]!.activities[1]!.suitabilityScore = 99;

    const parsed = ActivityRankingResponseSchema.safeParse(payload);
    assert.equal(parsed.success, false);
    assert.match(parsed.error.message, /non-increasing order of suitabilityScore/);
  });

  it('rejects duplicate activities on the same forecast day', () => {
    const payload = buildValidRankingPayload();
    payload.dailyRankings[0]!.activities[3]!.activity = 'Skiing';

    const parsed = ActivityRankingResponseSchema.safeParse(payload);
    assert.equal(parsed.success, false);
    assert.match(parsed.error.message, /Duplicate activity/);
  });

  it('validates LocationSearchResponse, AmbiguousLocationResponse, and ApiErrorResponse envelopes', () => {
    const baseMatch = buildValidRankingPayload().location;

    assert.equal(
      LocationSearchResponseSchema.safeParse({ query: 'Lon', matches: [baseMatch] }).success,
      true
    );

    assert.equal(
      AmbiguousLocationResponseSchema.safeParse({
        code: 'AMBIGUOUS_LOCATION',
        message: 'Multiple cities match Lon',
        query: 'Lon',
        matches: [baseMatch, { ...baseMatch, id: 6058560, countryCode: 'CA' }],
      }).success,
      true
    );

    assert.equal(
      ApiErrorResponseSchema.safeParse({
        error: {
          code: 'UPSTREAM_WEATHER_UNAVAILABLE',
          message: 'Weather provider is temporarily unavailable.',
          retryable: true,
        },
      }).success,
      true
    );
  });
});

describe('OpenMeteoMockServer & Dual HTTP Transports (fetch + playwright)', () => {
  const simulator = new OpenMeteoMockServer('127.0.0.1', 0);

  before(async () => {
    await simulator.start();
  });

  after(async () => {
    await simulator.stop();
  });

  it('serves diacritic- and punctuation-tolerant geocoding results and records calls', async () => {
    simulator.reset();
    const transport = createHttpTransport('fetch');
    try {
      const saoPaulo = await transport.get(
        `${simulator.baseUrl}/v1/search?name=sao%20paulo&count=5`,
        2000
      );
      assert.equal(saoPaulo.reachable, true);
      assert.equal(saoPaulo.status, 200);
      const body = saoPaulo.jsonBody as { results: Array<{ name: string; country_code: string }> };
      assert.equal(body.results[0]?.name, 'São Paulo');
      assert.equal(body.results[0]?.country_code, 'BR');

      const stJohns = await transport.get(
        `${simulator.baseUrl}/v1/search?name=St%20Johns&count=5`,
        2000
      );
      const stJohnsBody = stJohns.jsonBody as { results: Array<{ name: string }> };
      assert.equal(stJohnsBody.results[0]?.name, "St. John's");
      assert.equal(simulator.getRecordedRequests().length, 2);
    } finally {
      await transport.dispose();
    }
  });

  it('executes identically across NativeFetchTransport and PlaywrightApiTransport', async () => {
    simulator.reset();
    simulator.setWeatherProfileForCity('Dubai', 'extreme-desert-heatwave');

    for (const mode of ['fetch', 'playwright'] as const) {
      const transport = createHttpTransport(mode);
      try {
        const res = await transport.get(
          `${simulator.baseUrl}/v1/forecast?latitude=25.077&longitude=55.309&forecast_days=7`,
          3000
        );
        assert.equal(res.transport, mode);
        assert.equal(res.reachable, true);
        assert.equal(res.status, 200);
        const json = res.jsonBody as { daily: { temperature_2m_max: number[] } };
        assert.equal(json.daily.temperature_2m_max.length, 7);
        assert.equal(json.daily.temperature_2m_max[0], 42.5);
      } finally {
        await transport.dispose();
      }
    }
  });

  it('injects upstream HTTP 503/429 errors and enforces client timeout SLAs cleanly', async () => {
    simulator.reset();
    simulator.setFaultMode({
      kind: 'http_error',
      status: 429,
      reason: 'Rate limit exceeded',
      target: 'forecast',
    });

    const fetchTransport = createHttpTransport('fetch');
    const pwTransport = createHttpTransport('playwright');
    try {
      const throttled = await fetchTransport.get(
        `${simulator.baseUrl}/v1/forecast?latitude=41.89&longitude=12.51`,
        2000
      );
      assert.equal(throttled.reachable, true);
      assert.equal(throttled.status, 429);

      simulator.setFaultMode({
        kind: 'delay_timeout',
        delayMs: 1500,
        target: 'forecast',
      });
      const timedOut = await pwTransport.get(
        `${simulator.baseUrl}/v1/forecast?latitude=41.89&longitude=12.51`,
        250
      );
      assert.equal(timedOut.reachable, false);
      assert.equal(timedOut.timedOut, true);
    } finally {
      await fetchTransport.dispose();
      await pwTransport.dispose();
    }
  });
});
