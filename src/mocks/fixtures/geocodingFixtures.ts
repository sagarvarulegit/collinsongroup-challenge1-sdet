export interface OpenMeteoGeocodingResult {
  readonly id: number;
  readonly name: string;
  readonly latitude: number;
  readonly longitude: number;
  readonly elevation: number;
  readonly feature_code: string;
  readonly country_code: string;
  readonly country: string;
  readonly admin1?: string;
  readonly timezone: string;
  readonly population?: number;
  readonly coastal?: boolean;
}

export const GEOCODING_CATALOG: readonly OpenMeteoGeocodingResult[] = [
  {
    id: 3027301,
    name: 'Chamonix-Mont-Blanc',
    latitude: 45.92375,
    longitude: 6.86933,
    elevation: 1035,
    feature_code: 'PPL',
    country_code: 'FR',
    country: 'France',
    admin1: 'Auvergne-Rhône-Alpes',
    timezone: 'Europe/Paris',
    population: 9058,
    coastal: false,
  },
  {
    id: 2641549,
    name: 'Newquay',
    latitude: 50.4155,
    longitude: -5.0737,
    elevation: 32,
    feature_code: 'PPL',
    country_code: 'GB',
    country: 'United Kingdom',
    admin1: 'England',
    timezone: 'Europe/London',
    population: 22074,
    coastal: true,
  },
  {
    id: 3169070,
    name: 'Rome',
    latitude: 41.89193,
    longitude: 12.51133,
    elevation: 20,
    feature_code: 'PPLC',
    country_code: 'IT',
    country: 'Italy',
    admin1: 'Lazio',
    timezone: 'Europe/Rome',
    population: 2872800,
    coastal: false,
  },
  {
    id: 2643743,
    name: 'London',
    latitude: 51.50853,
    longitude: -0.12574,
    elevation: 25,
    feature_code: 'PPLC',
    country_code: 'GB',
    country: 'United Kingdom',
    admin1: 'England',
    timezone: 'Europe/London',
    population: 8961989,
    coastal: false,
  },
  {
    id: 6058560,
    name: 'London',
    latitude: 42.98339,
    longitude: -81.23304,
    elevation: 251,
    feature_code: 'PPL',
    country_code: 'CA',
    country: 'Canada',
    admin1: 'Ontario',
    timezone: 'America/Toronto',
    population: 422324,
    coastal: false,
  },
  {
    id: 5367929,
    name: 'Long Beach',
    latitude: 33.77005,
    longitude: -118.19374,
    elevation: 9,
    feature_code: 'PPL',
    country_code: 'US',
    country: 'United States',
    admin1: 'California',
    timezone: 'America/Los_Angeles',
    population: 466742,
    coastal: true,
  },
  {
    id: 2988507,
    name: 'Paris',
    latitude: 48.85341,
    longitude: 2.3488,
    elevation: 42,
    feature_code: 'PPLC',
    country_code: 'FR',
    country: 'France',
    admin1: 'Île-de-France',
    timezone: 'Europe/Paris',
    population: 2138551,
    coastal: false,
  },
  {
    id: 4717560,
    name: 'Paris',
    latitude: 33.66094,
    longitude: -95.55551,
    elevation: 183,
    feature_code: 'PPLA2',
    country_code: 'US',
    country: 'United States',
    admin1: 'Texas',
    timezone: 'America/Chicago',
    population: 24476,
    coastal: false,
  },
  {
    id: 2657896,
    name: 'Zürich',
    latitude: 47.36667,
    longitude: 8.55,
    elevation: 408,
    feature_code: 'PPLA',
    country_code: 'CH',
    country: 'Switzerland',
    admin1: 'Zurich',
    timezone: 'Europe/Zurich',
    population: 402762,
    coastal: false,
  },
  {
    id: 3448439,
    name: 'São Paulo',
    latitude: -23.5475,
    longitude: -46.63611,
    elevation: 769,
    feature_code: 'PPLA',
    country_code: 'BR',
    country: 'Brazil',
    admin1: 'São Paulo',
    timezone: 'America/Sao_Paulo',
    population: 12325232,
    coastal: false,
  },
  {
    id: 292223,
    name: 'Dubai',
    latitude: 25.07725,
    longitude: 55.30927,
    elevation: 5,
    feature_code: 'PPLA',
    country_code: 'AE',
    country: 'United Arab Emirates',
    admin1: 'Dubai',
    timezone: 'Asia/Dubai',
    population: 3331420,
    coastal: true,
  },
  {
    id: 2636713,
    name: 'Stratford-upon-Avon',
    latitude: 52.19166,
    longitude: -1.70734,
    elevation: 72,
    feature_code: 'PPL',
    country_code: 'GB',
    country: 'United Kingdom',
    admin1: 'England',
    timezone: 'Europe/London',
    population: 27830,
    coastal: false,
  },
  {
    id: 6324733,
    name: "St. John's",
    latitude: 47.56494,
    longitude: -52.70931,
    elevation: 11,
    feature_code: 'PPLA',
    country_code: 'CA',
    country: 'Canada',
    admin1: 'Newfoundland and Labrador',
    timezone: 'America/St_Johns',
    population: 113948,
    coastal: true,
  },
];

export function normalizeLocationText(input: string): string {
  return input
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();
}

export function normalizeLoosePunctuation(input: string): string {
  return normalizeLocationText(input)
    .replace(/[.'’]/g, '')
    .replace(/-/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function searchGeocodingCatalog(
  rawQuery: string,
  count = 10,
  countryCode?: string
): OpenMeteoGeocodingResult[] {
  const normalized = normalizeLocationText(rawQuery);
  const looseQuery = normalizeLoosePunctuation(rawQuery);
  if (normalized.length < 2) {
    return [];
  }

  return GEOCODING_CATALOG.filter((entry) => {
    if (countryCode && entry.country_code.toLowerCase() !== countryCode.toLowerCase()) {
      return false;
    }
    const candidateName = normalizeLocationText(entry.name);
    const looseCandidate = normalizeLoosePunctuation(entry.name);
    const shortAlias = candidateName.split('-')[0] ?? candidateName;
    if (normalized.length === 2) {
      return (
        candidateName === normalized ||
        shortAlias === normalized ||
        looseCandidate === looseQuery
      );
    }
    return (
      candidateName.startsWith(normalized) ||
      shortAlias.startsWith(normalized) ||
      (looseQuery.length >= 3 && looseCandidate.startsWith(looseQuery))
    );
  })
    .slice()
    .sort((a, b) => (b.population ?? 0) - (a.population ?? 0))
    .slice(0, count);
}
