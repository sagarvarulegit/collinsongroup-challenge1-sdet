import {
  After,
  AfterAll,
  Before,
  BeforeAll,
  ITestCaseHookParameter,
  Status,
} from '@cucumber/cucumber';
import fs from 'node:fs';
import path from 'node:path';
import { ActivityTestWorld, sharedOpenMeteoMock } from './world';

BeforeAll(async function () {
  fs.mkdirSync(path.resolve(process.cwd(), 'reports'), { recursive: true });
  await sharedOpenMeteoMock.start();
});

Before(function (this: ActivityTestWorld) {
  this.openMeteoMock.reset();
  this.lastResponse = null;
  this.selectedLocationId = null;
});

After(async function (this: ActivityTestWorld, scenario: ITestCaseHookParameter) {
  try {
    if (scenario.result?.status === Status.FAILED) {
      const diagnosticSnapshot = {
        scenario: scenario.pickle.name,
        httpTransport: this.apiClient.transportDisplayName,
        upstreamSimulator: {
          baseUrl: this.openMeteoMock.baseUrl,
          summary: this.openMeteoMock.currentStateSummary,
          recordedUpstreamRequests: this.openMeteoMock.getRecordedRequests(),
        },
        attemptedApiCall: this.lastResponse
          ? {
              method: this.lastResponse.method,
              url: this.lastResponse.url,
              transport: this.lastResponse.transport,
              reachable: this.lastResponse.reachable,
              timedOut: this.lastResponse.timedOut,
              status: this.lastResponse.status,
              durationMs: this.lastResponse.durationMs,
              transportError: this.lastResponse.transportError,
              responsePreview: this.lastResponse.rawBody.slice(0, 1000),
            }
          : null,
      };

      this.attach(JSON.stringify(diagnosticSnapshot, null, 2), 'application/json');
    }
  } finally {
    await this.apiClient.dispose();
  }
});

AfterAll(async function () {
  await sharedOpenMeteoMock.stop();
});
