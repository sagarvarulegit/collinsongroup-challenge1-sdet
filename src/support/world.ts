import { IWorldOptions, setWorldConstructor, World } from '@cucumber/cucumber';
import { ZodType } from 'zod';
import {
  ActivityApiClient,
  ApiCallResult,
  HttpTransportName,
} from '../clients/activityApiClient';
import { parseHttpTransport, testEnv } from '../config/env';
import { OpenMeteoMockServer } from '../mocks/openMeteoMockServer';

export const sharedOpenMeteoMock = new OpenMeteoMockServer(
  testEnv.openMeteoMockHost,
  testEnv.openMeteoMockPort
);

interface WorldParameters {
  readonly httpTransport?: string;
}

export class ActivityTestWorld extends World<WorldParameters> {
  public readonly apiClient: ActivityApiClient;
  public readonly openMeteoMock: OpenMeteoMockServer;
  public lastResponse: ApiCallResult | null = null;
  public selectedLocationId: number | null = null;

  constructor(options: IWorldOptions<WorldParameters>) {
    super(options);
    const resolvedTransport: HttpTransportName = process.env.HTTP_TRANSPORT
      ? parseHttpTransport(process.env.HTTP_TRANSPORT, testEnv.defaultHttpTransport)
      : parseHttpTransport(options.parameters?.httpTransport, testEnv.defaultHttpTransport);

    this.apiClient = new ActivityApiClient(
      testEnv.sutBaseUrl,
      testEnv.apiClientTimeoutMs,
      resolvedTransport
    );
    this.openMeteoMock = sharedOpenMeteoMock;
  }

  public requireResponse(): ApiCallResult {
    if (!this.lastResponse) {
      throw new Error('No API request has been executed in this scenario yet.');
    }
    return this.lastResponse;
  }

  public assertHttpStatus(expectedStatus: number, contractDescription: string): ApiCallResult {
    const response = this.requireResponse();

    if (!response.reachable) {
      const failureKind = response.timedOut
        ? `SUT request timed out after ${response.durationMs}ms (${response.transportError})`
        : `No System Under Test reachable at ${testEnv.sutBaseUrl} (${response.transportError ?? 'connection refused'})`;

      throw new Error(
        [
          `[SPEC-FIRST RED STATE] Expected HTTP ${expectedStatus} (${contractDescription}), but ${failureKind}.`,
          `  HTTP Transport    : ${this.apiClient.transportDisplayName}`,
          `  Attempted Request : ${response.method} ${response.url}`,
          `  Upstream Stub     : ${this.openMeteoMock.currentStateSummary}`,
          `  Expected Contract : HTTP ${expectedStatus} (${contractDescription})`,
        ].join('\n')
      );
    }

    if (response.status !== expectedStatus) {
      throw new Error(
        [
          `Expected HTTP ${expectedStatus} (${contractDescription}), but received HTTP ${response.status}.`,
          `  HTTP Transport : ${this.apiClient.transportDisplayName}`,
          `  Request        : ${response.method} ${response.url}`,
          `  Response       : ${response.rawBody.slice(0, 600)}`,
        ].join('\n')
      );
    }

    const contentType = response.headers['content-type'] ?? '';
    if (!contentType.includes('application/json')) {
      throw new Error(
        `Expected JSON response ('Content-Type: application/json'), but received '${contentType || '<missing>'}'`
      );
    }

    return response;
  }

  public parseContract<T>(schema: ZodType<T>, schemaName: string): T {
    const response = this.requireResponse();
    const parsed = schema.safeParse(response.jsonBody);
    if (!parsed.success) {
      const issues = parsed.error.issues
        .map((issue) => `  - ${issue.path.join('.') || '<root>'}: ${issue.message}`)
        .join('\n');
      throw new Error(
        [
          `Response from ${response.url} violated ${schemaName}:`,
          issues,
          `  Raw Payload: ${response.rawBody.slice(0, 800)}`,
        ].join('\n')
      );
    }
    return parsed.data;
  }
}

setWorldConstructor(ActivityTestWorld);
