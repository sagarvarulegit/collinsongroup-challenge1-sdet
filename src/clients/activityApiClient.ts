import { NativeFetchTransport } from './transports/fetchTransport';
import {
  ApiCallResult,
  HttpTransport,
  HttpTransportName,
} from './transports/httpTransport';
import type { PlaywrightApiTransport as PlaywrightApiTransportType } from './transports/playwrightTransport';

export type { ApiCallResult, HttpTransport, HttpTransportName };

export interface RankingQueryOptions {
  readonly city?: string;
  readonly countryCode?: string;
  readonly locationId?: number | string;
}

export function createHttpTransport(mode: HttpTransportName): HttpTransport {
  if (mode === 'playwright') {
    // Lazily loaded so the pure Cucumber ('fetch') profile runs with zero Playwright runtime footprint
    const { PlaywrightApiTransport } = require('./transports/playwrightTransport') as {
      PlaywrightApiTransport: new () => PlaywrightApiTransportType;
    };
    return new PlaywrightApiTransport();
  }
  return new NativeFetchTransport();
}

export class ActivityApiClient {
  private readonly transport: HttpTransport;

  constructor(
    private readonly baseUrl: string,
    private readonly timeoutMs: number,
    transportMode: HttpTransportName = 'fetch'
  ) {
    this.transport = createHttpTransport(transportMode);
  }

  public get transportName(): HttpTransportName {
    return this.transport.name;
  }

  public get transportDisplayName(): string {
    return this.transport.displayName;
  }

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
    return this.transport.get(url.toString(), this.timeoutMs);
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
    return this.transport.get(url.toString(), this.timeoutMs);
  }

  public async dispose(): Promise<void> {
    await this.transport.dispose();
  }
}
