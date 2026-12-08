export type WeatherProfileName =
  | 'alpine-heavy-snow'
  | 'coastal-surf-swell'
  | 'mild-clear-sightseeing'
  | 'severe-storm-washout'
  | 'extreme-desert-heatwave'
  | 'shifting-7day-front'
  | 'null-corrupted-datapoints';

export interface DailyWeatherSnapshot {
  readonly weatherCode: number | null;
  readonly tempMaxC: number | null;
  readonly tempMinC: number | null;
  readonly precipitationMm: number | null;
  readonly rainMm: number | null;
  readonly snowfallCm: number | null;
  readonly windMaxKmh: number | null;
  readonly waveHeightMaxM: number | null;
}

export interface OpenMeteoForecastPayload {
  latitude: number;
  longitude: number;
  generationtime_ms: number;
  utc_offset_seconds: number;
  timezone: string;
  timezone_abbreviation: string;
  elevation: number;
  daily_units: {
    time: string;
    weather_code: string;
    temperature_2m_max: string;
    temperature_2m_min: string;
    precipitation_sum: string;
    rain_sum: string;
    snowfall_sum: string;
    wind_speed_10m_max: string;
  };
  daily: {
    time: string[];
    weather_code: Array<number | null>;
    temperature_2m_max: Array<number | null>;
    temperature_2m_min: Array<number | null>;
    precipitation_sum: Array<number | null>;
    rain_sum: Array<number | null>;
    snowfall_sum: Array<number | null>;
    wind_speed_10m_max: Array<number | null>;
  };
}

export interface OpenMeteoMarinePayload {
  latitude: number;
  longitude: number;
  generationtime_ms: number;
  utc_offset_seconds: number;
  timezone: string;
  daily_units: {
    time: string;
    wave_height_max: string;
  };
  daily: {
    time: string[];
    wave_height_max: Array<number | null>;
  };
}

export function buildNextSevenIsoDates(anchorDate = '2026-12-09'): string[] {
  const startMs = Date.parse(`${anchorDate}T00:00:00Z`);
  return Array.from({ length: 7 }, (_, idx) => {
    const dt = new Date(startMs + idx * 86_400_000);
    return dt.toISOString().slice(0, 10);
  });
}

const UNIFORM_PROFILES: Record<
  Exclude<WeatherProfileName, 'shifting-7day-front' | 'null-corrupted-datapoints'>,
  DailyWeatherSnapshot
> = {
  // WMO 75: Heavy snow fall, sub-zero alpine conditions
  'alpine-heavy-snow': {
    weatherCode: 75,
    tempMaxC: -3.5,
    tempMinC: -10.2,
    precipitationMm: 19.0,
    rainMm: 0,
    snowfallCm: 18.5,
    windMaxKmh: 18.0,
    waveHeightMaxM: null,
  },
  // WMO 1: Mainly clear, warm coastal air, clean 1.8m surf swell, moderate breeze
  'coastal-surf-swell': {
    weatherCode: 1,
    tempMaxC: 24.0,
    tempMinC: 17.5,
    precipitationMm: 0,
    rainMm: 0,
    snowfallCm: 0,
    windMaxKmh: 19.0,
    waveHeightMaxM: 1.8,
  },
  // WMO 0: Clear sky, 22°C pleasant sightseeing weather, dry, light breeze, inland
  'mild-clear-sightseeing': {
    weatherCode: 0,
    tempMaxC: 22.0,
    tempMinC: 13.0,
    precipitationMm: 0,
    rainMm: 0,
    snowfallCm: 0,
    windMaxKmh: 10.5,
    waveHeightMaxM: null,
  },
  // WMO 95: Thunderstorm & heavy rain, gale-force gusts
  'severe-storm-washout': {
    weatherCode: 95,
    tempMaxC: 9.0,
    tempMinC: 5.0,
    precipitationMm: 34.0,
    rainMm: 34.0,
    snowfallCm: 0,
    windMaxKmh: 66.0,
    waveHeightMaxM: null,
  },
  // WMO 0: Clear sky & dry, but extreme 42.5°C heatwave and flat water (unsafe for outdoor walking)
  'extreme-desert-heatwave': {
    weatherCode: 0,
    tempMaxC: 42.5,
    tempMinC: 31.0,
    precipitationMm: 0,
    rainMm: 0,
    snowfallCm: 0,
    windMaxKmh: 14.0,
    waveHeightMaxM: 0.3,
  },
};

const SHIFTING_FRONT_DAYS: readonly DailyWeatherSnapshot[] = [
  // Days 1-2: Heavy alpine snowfall -> Skiing optimal
  {
    weatherCode: 75,
    tempMaxC: -4.0,
    tempMinC: -11.0,
    precipitationMm: 21.0,
    rainMm: 0,
    snowfallCm: 20.0,
    windMaxKmh: 16.0,
    waveHeightMaxM: null,
  },
  {
    weatherCode: 73,
    tempMaxC: -2.0,
    tempMinC: -8.5,
    precipitationMm: 14.0,
    rainMm: 0,
    snowfallCm: 13.5,
    windMaxKmh: 14.0,
    waveHeightMaxM: null,
  },
  // Days 3-4: Thunderstorms & heavy rain thaw -> Indoor Sightseeing optimal
  {
    weatherCode: 95,
    tempMaxC: 8.0,
    tempMinC: 3.5,
    precipitationMm: 30.0,
    rainMm: 30.0,
    snowfallCm: 0,
    windMaxKmh: 58.0,
    waveHeightMaxM: null,
  },
  {
    weatherCode: 65,
    tempMaxC: 10.0,
    tempMinC: 5.0,
    precipitationMm: 26.0,
    rainMm: 26.0,
    snowfallCm: 0,
    windMaxKmh: 48.0,
    waveHeightMaxM: null,
  },
  // Days 5-7: Clear skies, dry, 20-22°C -> Outdoor Sightseeing optimal
  {
    weatherCode: 1,
    tempMaxC: 20.0,
    tempMinC: 11.0,
    precipitationMm: 0,
    rainMm: 0,
    snowfallCm: 0,
    windMaxKmh: 11.0,
    waveHeightMaxM: null,
  },
  {
    weatherCode: 0,
    tempMaxC: 22.0,
    tempMinC: 12.5,
    precipitationMm: 0,
    rainMm: 0,
    snowfallCm: 0,
    windMaxKmh: 9.5,
    waveHeightMaxM: null,
  },
  {
    weatherCode: 0,
    tempMaxC: 21.5,
    tempMinC: 12.0,
    precipitationMm: 0,
    rainMm: 0,
    snowfallCm: 0,
    windMaxKmh: 10.0,
    waveHeightMaxM: null,
  },
];

export function resolveDailySnapshots(profile: WeatherProfileName): DailyWeatherSnapshot[] {
  if (profile === 'shifting-7day-front') {
    return [...SHIFTING_FRONT_DAYS];
  }
  if (profile === 'null-corrupted-datapoints') {
    return Array.from({ length: 7 }, () => ({
      weatherCode: null,
      tempMaxC: null,
      tempMinC: null,
      precipitationMm: null,
      rainMm: null,
      snowfallCm: null,
      windMaxKmh: null,
      waveHeightMaxM: null,
    }));
  }
  const template = UNIFORM_PROFILES[profile];
  return Array.from({ length: 7 }, () => ({ ...template }));
}

export function buildOpenMeteoForecastResponse(params: {
  latitude: number;
  longitude: number;
  elevation?: number;
  timezone?: string;
  profile: WeatherProfileName;
  dates?: string[];
}): OpenMeteoForecastPayload {
  const dates = params.dates ?? buildNextSevenIsoDates();
  const snapshots = resolveDailySnapshots(params.profile);

  return {
    latitude: params.latitude,
    longitude: params.longitude,
    generationtime_ms: 0.42,
    utc_offset_seconds: 0,
    timezone: params.timezone ?? 'UTC',
    timezone_abbreviation: 'UTC',
    elevation: params.elevation ?? 25,
    daily_units: {
      time: 'iso8601',
      weather_code: 'wmo code',
      temperature_2m_max: '°C',
      temperature_2m_min: '°C',
      precipitation_sum: 'mm',
      rain_sum: 'mm',
      snowfall_sum: 'cm',
      wind_speed_10m_max: 'km/h',
    },
    daily: {
      time: dates,
      weather_code: snapshots.map((d) => d.weatherCode),
      temperature_2m_max: snapshots.map((d) => d.tempMaxC),
      temperature_2m_min: snapshots.map((d) => d.tempMinC),
      precipitation_sum: snapshots.map((d) => d.precipitationMm),
      rain_sum: snapshots.map((d) => d.rainMm),
      snowfall_sum: snapshots.map((d) => d.snowfallCm),
      wind_speed_10m_max: snapshots.map((d) => d.windMaxKmh),
    },
  };
}

export function buildOpenMeteoMarineResponse(params: {
  latitude: number;
  longitude: number;
  timezone?: string;
  profile: WeatherProfileName;
  dates?: string[];
}): OpenMeteoMarinePayload {
  const dates = params.dates ?? buildNextSevenIsoDates();
  const snapshots = resolveDailySnapshots(params.profile);

  return {
    latitude: params.latitude,
    longitude: params.longitude,
    generationtime_ms: 0.31,
    utc_offset_seconds: 0,
    timezone: params.timezone ?? 'UTC',
    daily_units: {
      time: 'iso8601',
      wave_height_max: 'm',
    },
    daily: {
      time: dates,
      wave_height_max: snapshots.map((d) => d.waveHeightMaxM),
    },
  };
}
