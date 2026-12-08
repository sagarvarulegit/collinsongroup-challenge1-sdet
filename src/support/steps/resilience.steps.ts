import { Given, Then, When } from '@cucumber/cucumber';
import { expect } from 'expect';
import {
  AmbiguousLocationResponseSchema,
  ApiErrorCodeSchema,
  ApiErrorResponseSchema,
} from '../../contracts/activityApi.contract';
import { ActivityTestWorld } from '../world';

Given(
  'Open-Meteo responds with HTTP {int} and reason {string}',
  function (this: ActivityTestWorld, statusCode: number, reason: string) {
    this.openMeteoMock.setFaultMode({
      kind: 'http_error',
      status: statusCode,
      reason,
      target: 'forecast',
    });
  }
);

Given(
  'Open-Meteo delays responses by {int} milliseconds',
  function (this: ActivityTestWorld, delayMs: number) {
    this.openMeteoMock.setFaultMode({
      kind: 'delay_timeout',
      delayMs,
      target: 'forecast',
    });
  }
);

When(
  'I request 7-day activity rankings with raw locationId {string}',
  async function (this: ActivityTestWorld, rawLocationId: string) {
    this.lastResponse = await this.apiClient.getActivityRankings({
      locationId: rawLocationId,
    });
  }
);

Then(
  'the error response status should be {int}',
  function (this: ActivityTestWorld, expectedStatus: number) {
    this.assertHttpStatus(expectedStatus, 'ApiErrorResponse');
  }
);

Then(
  'the error response should have code {string} with retryable {string}',
  function (
    this: ActivityTestWorld,
    expectedCodeRaw: string,
    expectedRetryableRaw: string
  ) {
    const expectedCode = ApiErrorCodeSchema.parse(expectedCodeRaw);
    const expectedRetryable = expectedRetryableRaw === 'true';
    const payload = this.parseContract(
      ApiErrorResponseSchema,
      'ApiErrorResponseSchema'
    );

    expect(payload.error.code).toBe(expectedCode);
    expect(payload.error.retryable).toBe(expectedRetryable);
  }
);

Then(
  'no upstream requests should have been sent to Open-Meteo',
  function (this: ActivityTestWorld) {
    expect(this.openMeteoMock.getRecordedRequests()).toHaveLength(0);
  }
);

Then(
  'the ambiguity response status should be {int}',
  function (this: ActivityTestWorld, expectedStatus: number) {
    this.assertHttpStatus(expectedStatus, 'AmbiguousLocationResponse');
  }
);

Then(
  'the ambiguity response should conform to the AmbiguousLocationResponse contract with at least {int} candidate matches',
  function (this: ActivityTestWorld, minMatches: number) {
    const payload = this.parseContract(
      AmbiguousLocationResponseSchema,
      'AmbiguousLocationResponseSchema'
    );
    expect(payload.matches.length).toBeGreaterThanOrEqual(minMatches);
  }
);

Then(
  'the error message should not leak stack traces or internal upstream hostnames',
  function (this: ActivityTestWorld) {
    const payload = this.parseContract(
      ApiErrorResponseSchema,
      'ApiErrorResponseSchema'
    );
    const msg = payload.error.message;
    expect(msg).not.toMatch(/at\s+\w+\s*\(/);
    expect(msg).not.toContain('open-meteo.com');
    expect(msg).not.toContain('127.0.0.1');
  }
);
