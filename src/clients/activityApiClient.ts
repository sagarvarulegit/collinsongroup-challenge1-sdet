export interface ApiCallResult<T = unknown> {
  readonly method: 'GET';
  readonly url: string;
  readonly reachable: boolean;
  readonly timedOut: boolean;
  readonly status: number | null;
  readonly headers: Record<string, string>;
  readonly rawBody: string;
  readonly jsonBody: T | null;
  readonly durationMs: number;
  readonly transportError?: string;
}

export interface RankingQueryOptions {
  readonly city?: string;
  readonly countryCode?: string;
  readonly locationId?: number | string;
}

export class ActivityApiClient {
  constructor(
    private readonly baseUrl: string,
    private readonly timeoutMs: number
  ) {}

  public async searchLocations(params: {
    q?: string;
    limit?: number;
  }): Promise<ApiCallResult> {
    const url = new URL('/api/v1/locations', this.baseUrl);
    if (params.q !== undefined) {
      url.searchParams.set('q', params.q);
    }
    if (params.limit !== undefined) {
      url.searchParams.set('limit', String(params.limit));
    }
    return this.executeGet(url.toString());
  }

  public async getActivityRankings(
    options: RankingQueryOptions
  ): Promise<ApiCallResult> {
    const url = new URL('/api/v1/activities/rankings', this.baseUrl);
    if (options.city !== undefined) {
      url.searchParams.set('city', options.city);
    }
    if (options.countryCode !== undefined) {
      url.searchParams.set('countryCode', options.countryCode);
    }
    if (options.locationId !== undefined) {
      url.searchParams.set('locationId', String(options.locationId));
    }
    return this.executeGet(url.toString());
  }

  private async executeGet(requestUrl: string): Promise<ApiCallResult> {
    const startedAt = performance.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await fetch(requestUrl, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
        },
        signal: controller.signal,
      });

      const durationMs = Math.round(performance.now() - startedAt);
      const rawBody = await response.text();
      const headers: Record<string, string> = {};
      response.headers.forEach((val, key) => {
        headers[key.toLowerCase()] = val;
      });

      let jsonBody: unknown = null;
      if (rawBody.trim().length > 0) {
        try {
          jsonBody = JSON.parse(rawBody);
        } catch {
          jsonBody = null;
        }
      }

      return {
        method: 'GET',
        url: requestUrl,
        reachable: true,
        timedOut: false,
        status: response.status,
        headers,
        rawBody,
        jsonBody,
        durationMs,
      };
    } catch (err: unknown) {
      const durationMs = Math.round(performance.now() - startedAt);
      const isAbort =
        err instanceof Error &&
        (err.name === 'AbortError' || err.message.toLowerCase().includes('aborted'));
      const causeCode =
        err instanceof Error &&
        typeof (err as Error & { cause?: { code?: string } }).cause?.code === 'string'
          ? (err as Error & { cause: { code: string } }).cause.code
          : undefined;
      const message =
        err instanceof Error
          ? causeCode
            ? `${err.message} (${causeCode})`
            : err.message
          : String(err);

      return {
        method: 'GET',
        url: requestUrl,
        reachable: false,
        timedOut: isAbort,
        status: null,
        headers: {},
        rawBody: '',
        jsonBody: null,
        durationMs,
        transportError: isAbort
          ? `Client request exceeded ${this.timeoutMs}ms timeout SLA`
          : message,
      };
    } finally {
      clearTimeout(timer);
    }
  }
}
