import dotenv from 'dotenv';
import { HttpTransportName } from '../clients/transports/httpTransport';

dotenv.config({ quiet: true });

export interface TestEnvConfig {
  readonly sutBaseUrl: string;
  readonly openMeteoMockHost: string;
  readonly openMeteoMockPort: number;
  readonly apiClientTimeoutMs: number;
  readonly defaultHttpTransport: HttpTransportName;
}

function parsePort(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isInteger(parsed) && parsed >= 0 && parsed <= 65535 ? parsed : fallback;
}

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

export function parseHttpTransport(
  raw: string | undefined,
  fallback: HttpTransportName = 'fetch'
): HttpTransportName {
  if (!raw) return fallback;
  const normalized = raw.trim().toLowerCase();
  if (normalized === 'playwright') return 'playwright';
  if (normalized === 'fetch') return 'fetch';
  return fallback;
}

export const testEnv: TestEnvConfig = {
  sutBaseUrl: (process.env.SUT_BASE_URL ?? 'http://127.0.0.1:3000').replace(/\/+$/, ''),
  openMeteoMockHost: process.env.OPEN_METEO_MOCK_HOST ?? '127.0.0.1',
  openMeteoMockPort: parsePort(process.env.OPEN_METEO_MOCK_PORT, 4010),
  apiClientTimeoutMs: parsePositiveInt(process.env.API_CLIENT_TIMEOUT_MS, 4000),
  defaultHttpTransport: parseHttpTransport(process.env.HTTP_TRANSPORT, 'fetch'),
};
