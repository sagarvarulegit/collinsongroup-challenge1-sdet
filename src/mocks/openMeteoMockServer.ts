import http from 'node:http';
import { URL } from 'node:url';
import {
  GEOCODING_CATALOG,
  searchGeocodingCatalog,
} from './fixtures/geocodingFixtures';
import {
  buildOpenMeteoForecastResponse,
  buildOpenMeteoMarineResponse,
  WeatherProfileName,
} from './fixtures/weatherFixtures';

export type FaultTargetService = 'all' | 'forecast' | 'geocoding';

export type UpstreamFaultMode =
  | { readonly kind: 'none' }
  | {
      readonly kind: 'http_error';
      readonly status: number;
      readonly reason: string;
      readonly target?: FaultTargetService;
    }
  | {
      readonly kind: 'delay_timeout';
      readonly delayMs: number;
      readonly target?: FaultTargetService;
    }
  | {
      readonly kind: 'malformed_json';
      readonly target?: FaultTargetService;
    };

export interface RecordedUpstreamRequest {
  readonly method: string;
  readonly pathname: string;
  readonly query: Record<string, string>;
  readonly timestampIso: string;
}

export class OpenMeteoMockServer {
  private server: http.Server | null = null;
  private activeProfile: WeatherProfileName = 'mild-clear-sightseeing';
  private cityProfiles = new Map<string, WeatherProfileName>();
  private faultMode: UpstreamFaultMode = { kind: 'none' };
  private recordedRequests: RecordedUpstreamRequest[] = [];
  private boundPort = 0;

  constructor(
    private readonly host: string,
    private readonly preferredPort: number
  ) {}

  public get baseUrl(): string {
    return `http://${this.host}:${this.boundPort || this.preferredPort}`;
  }

  public get currentStateSummary(): string {
    const faultLabel =
      this.faultMode.kind === 'none'
        ? 'healthy'
        : this.faultMode.kind === 'http_error'
          ? `fault=HTTP_${this.faultMode.status}(${this.faultMode.target ?? 'all'})`
          : this.faultMode.kind === 'delay_timeout'
            ? `fault=DELAY_${this.faultMode.delayMs}ms(${this.faultMode.target ?? 'forecast'})`
            : `fault=MALFORMED_JSON(${this.faultMode.target ?? 'forecast'})`;
    const overrides = Array.from(this.cityProfiles.entries())
      .map(([k, v]) => `${k}->${v}`)
      .join(', ');
    return `Open-Meteo Simulator @ ${this.baseUrl} [defaultProfile=${this.activeProfile}${overrides ? `, overrides={${overrides}}` : ''}, ${faultLabel}, upstreamCalls=${this.recordedRequests.length}]`;
  }

  public async start(): Promise<void> {
    if (this.server) return;

    this.server = http.createServer((req, res) => {
      void this.handleRequest(req, res);
    });

    await new Promise<void>((resolve, reject) => {
      this.server?.once('error', reject);
      this.server?.listen(this.preferredPort, this.host, () => {
        const address = this.server?.address();
        if (address && typeof address === 'object') {
          this.boundPort = address.port;
        } else {
          this.boundPort = this.preferredPort;
        }
        resolve();
      });
    });
  }

  public async stop(): Promise<void> {
    if (!this.server) return;
    const srv = this.server;
    this.server = null;
    await new Promise<void>((resolve, reject) => {
      srv.close((err) => (err ? reject(err) : resolve()));
    });
  }

  public reset(): void {
    this.activeProfile = 'mild-clear-sightseeing';
    this.cityProfiles.clear();
    this.faultMode = { kind: 'none' };
    this.recordedRequests = [];
  }

  public setWeatherProfileForCity(cityName: string, profile: WeatherProfileName): void {
    this.cityProfiles.set(cityName.toLowerCase(), profile);
    this.activeProfile = profile;
  }

  public setDefaultWeatherProfile(profile: WeatherProfileName): void {
    this.activeProfile = profile;
  }

  public setFaultMode(mode: UpstreamFaultMode): void {
    this.faultMode = mode;
  }

  public getRecordedRequests(): readonly RecordedUpstreamRequest[] {
    return [...this.recordedRequests];
  }

  private shouldApplyFault(pathname: string): boolean {
    if (this.faultMode.kind === 'none') return false;
    const target = this.faultMode.target ?? 'all';
    if (target === 'all') return true;
    const isGeocoding = pathname === '/v1/search' || pathname === '/v1/get';
    const isForecast = pathname === '/v1/forecast' || pathname === '/v1/marine';
    return target === 'geocoding' ? isGeocoding : isForecast;
  }

  private resolveProfileForCoordinates(lat: number, lon: number): WeatherProfileName {
    const matchedCity = GEOCODING_CATALOG.find(
      (c) => Math.abs(c.latitude - lat) < 0.25 && Math.abs(c.longitude - lon) < 0.25
    );
    if (matchedCity) {
      const specific = this.cityProfiles.get(matchedCity.name.toLowerCase());
      if (specific) return specific;
      const shortName = matchedCity.name.split('-')[0]?.toLowerCase();
      if (shortName && this.cityProfiles.has(shortName)) {
        return this.cityProfiles.get(shortName)!;
      }
    }
    return this.activeProfile;
  }

  private async handleRequest(
    req: http.IncomingMessage,
    res: http.ServerResponse
  ): Promise<void> {
    const parsedUrl = new URL(req.url ?? '/', this.baseUrl);
    const query: Record<string, string> = {};
    parsedUrl.searchParams.forEach((value, key) => {
      query[key] = value;
    });

    this.recordedRequests.push({
      method: req.method ?? 'GET',
      pathname: parsedUrl.pathname,
      query,
      timestampIso: new Date().toISOString(),
    });

    if (parsedUrl.pathname === '/__health') {
      this.sendJson(res, 200, { status: 'ok', requestsRecorded: this.recordedRequests.length });
      return;
    }

    if (this.shouldApplyFault(parsedUrl.pathname)) {
      if (this.faultMode.kind === 'delay_timeout') {
        const delayMs = this.faultMode.delayMs;
        const clientDisconnected = await new Promise<boolean>((resolve) => {
          const timer = setTimeout(() => resolve(false), delayMs);
          timer.unref();
          res.once('close', () => {
            clearTimeout(timer);
            resolve(true);
          });
        });
        if (clientDisconnected || res.writableEnded || res.destroyed) {
          return;
        }
      }

      if (this.faultMode.kind === 'http_error') {
        this.sendJson(res, this.faultMode.status, {
          error: true,
          reason: this.faultMode.reason,
        });
        return;
      }

      if (this.faultMode.kind === 'malformed_json') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end('{"daily": {"time": ["2026-12-09"], "weather_code": [BROKEN_PAYLOAD');
        return;
      }
    }

    // 1. Open-Meteo Geocoding Search endpoint: GET /v1/search?name=...&count=...
    if (parsedUrl.pathname === '/v1/search') {
      const name = query.name ?? '';
      const count = query.count ? Number.parseInt(query.count, 10) : 10;
      const countryCode = query.countryCode ?? query.country_code;
      const results = searchGeocodingCatalog(name, Number.isNaN(count) ? 10 : count, countryCode);
      this.sendJson(
        res,
        200,
        results.length > 0 ? { results, generationtime_ms: 0.28 } : { generationtime_ms: 0.19 }
      );
      return;
    }

    // 2. Open-Meteo Geocoding Get-By-ID endpoint: GET /v1/get?id=...
    if (parsedUrl.pathname === '/v1/get') {
      const id = Number.parseInt(query.id ?? '', 10);
      const match = GEOCODING_CATALOG.find((item) => item.id === id);
      if (!match) {
        this.sendJson(res, 404, { error: true, reason: `Location ID ${query.id} not found` });
        return;
      }
      this.sendJson(res, 200, match);
      return;
    }

    // 3. Open-Meteo 7-Day Weather Forecast endpoint: GET /v1/forecast?latitude=...&longitude=...
    if (parsedUrl.pathname === '/v1/forecast') {
      const lat = Number.parseFloat(query.latitude ?? '');
      const lon = Number.parseFloat(query.longitude ?? '');
      if (Number.isNaN(lat) || Number.isNaN(lon)) {
        this.sendJson(res, 400, {
          error: true,
          reason: 'Parameter latitude and longitude must be valid floats',
        });
        return;
      }
      const profile = this.resolveProfileForCoordinates(lat, lon);
      const payload = buildOpenMeteoForecastResponse({
        latitude: lat,
        longitude: lon,
        timezone: query.timezone && query.timezone !== 'auto' ? query.timezone : 'UTC',
        profile,
      });
      this.sendJson(res, 200, payload);
      return;
    }

    // 4. Open-Meteo Marine endpoint: GET /v1/marine?latitude=...&longitude=...
    if (parsedUrl.pathname === '/v1/marine') {
      const lat = Number.parseFloat(query.latitude ?? '');
      const lon = Number.parseFloat(query.longitude ?? '');
      if (Number.isNaN(lat) || Number.isNaN(lon)) {
        this.sendJson(res, 400, {
          error: true,
          reason: 'Parameter latitude and longitude must be valid floats',
        });
        return;
      }
      const profile = this.resolveProfileForCoordinates(lat, lon);
      const payload = buildOpenMeteoMarineResponse({
        latitude: lat,
        longitude: lon,
        profile,
      });
      this.sendJson(res, 200, payload);
      return;
    }

    this.sendJson(res, 404, { error: true, reason: `Unknown Open-Meteo route ${parsedUrl.pathname}` });
  }

  private sendJson(res: http.ServerResponse, status: number, body: unknown): void {
    if (res.writableEnded || res.destroyed) return;
    const serialized = JSON.stringify(body);
    res.writeHead(status, {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Length': Buffer.byteLength(serialized),
    });
    res.end(serialized);
  }
}
