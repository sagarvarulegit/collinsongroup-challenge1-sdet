import { z } from 'zod';

export const CANONICAL_ACTIVITIES = [
  'Skiing',
  'Surfing',
  'Outdoor Sightseeing',
  'Indoor Sightseeing',
] as const;

export const SUITABILITY_BANDS = [
  'EXCELLENT',
  'GOOD',
  'FAIR',
  'POOR',
] as const;

export const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export const ActivityNameSchema = z.enum(CANONICAL_ACTIVITIES);
export type ActivityName = z.infer<typeof ActivityNameSchema>;

export const SuitabilityBandSchema = z.enum(SUITABILITY_BANDS);
export type SuitabilityBand = z.infer<typeof SuitabilityBandSchema>;

export const LocationMatchSchema = z.object({
  id: z.number().int().positive(),
  name: z.string().min(1),
  region: z.string().min(1).optional(),
  country: z.string().min(1),
  countryCode: z.string().length(2),
  displayName: z.string().min(1),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  elevation: z.number().optional(),
  timezone: z.string().min(1),
});
export type LocationMatch = z.infer<typeof LocationMatchSchema>;

export const LocationSearchResponseSchema = z.object({
  query: z.string(),
  matches: z.array(LocationMatchSchema),
});
export type LocationSearchResponse = z.infer<typeof LocationSearchResponseSchema>;

export const RankedActivityItemSchema = z.object({
  date: z.string().regex(ISO_DATE_REGEX, 'Expected ISO-8601 calendar date YYYY-MM-DD'),
  activity: ActivityNameSchema,
  rank: z.number().int().min(1).max(4),
  suitabilityScore: z.number().min(0).max(100),
  suitabilityBand: SuitabilityBandSchema,
  reasoning: z.string().trim().min(5, 'Reasoning must provide a human-readable weather explanation'),
});
export type RankedActivityItem = z.infer<typeof RankedActivityItemSchema>;

export const DailyActivityRankingSchema = z
  .object({
    date: z.string().regex(ISO_DATE_REGEX, 'Expected ISO-8601 calendar date YYYY-MM-DD'),
    activities: z.array(RankedActivityItemSchema).length(4),
  })
  .superRefine((day, ctx) => {
    const seenActivities = new Set<string>();
    const seenRanks = new Set<number>();

    day.activities.forEach((item, index) => {
      if (item.date !== day.date) {
        ctx.addIssue({
          code: 'custom',
          path: ['activities', index, 'date'],
          message: `Activity date '${item.date}' must match parent day '${day.date}'`,
        });
      }

      if (seenActivities.has(item.activity)) {
        ctx.addIssue({
          code: 'custom',
          path: ['activities', index, 'activity'],
          message: `Duplicate activity '${item.activity}' on '${day.date}'`,
        });
      }
      seenActivities.add(item.activity);

      if (seenRanks.has(item.rank)) {
        ctx.addIssue({
          code: 'custom',
          path: ['activities', index, 'rank'],
          message: `Duplicate rank '${item.rank}' on '${day.date}'`,
        });
      }
      seenRanks.add(item.rank);

      if (item.rank !== index + 1) {
        ctx.addIssue({
          code: 'custom',
          path: ['activities', index, 'rank'],
          message: `Activities must be ordered by rank 1..4 for direct frontend rendering (got rank ${item.rank} at index ${index})`,
        });
      }

      if (index > 0) {
        const previous = day.activities[index - 1];
        if (previous && item.suitabilityScore > previous.suitabilityScore) {
          ctx.addIssue({
            code: 'custom',
            path: ['activities', index, 'suitabilityScore'],
            message: `Activities on '${day.date}' must be sorted in non-increasing order of suitabilityScore (${previous.activity}=${previous.suitabilityScore} before ${item.activity}=${item.suitabilityScore})`,
          });
        }
      }
    });
  });
export type DailyActivityRanking = z.infer<typeof DailyActivityRankingSchema>;

export const ActivityRankingResponseSchema = z
  .object({
    location: LocationMatchSchema,
    generatedAt: z.string().datetime({ offset: true }),
    forecastDays: z.literal(7),
    dailyRankings: z.array(DailyActivityRankingSchema).length(7),
  })
  .superRefine((payload, ctx) => {
    for (let i = 1; i < payload.dailyRankings.length; i += 1) {
      const prev = payload.dailyRankings[i - 1];
      const curr = payload.dailyRankings[i];
      if (!prev || !curr) continue;

      const prevTime = Date.parse(`${prev.date}T00:00:00Z`);
      const currTime = Date.parse(`${curr.date}T00:00:00Z`);
      const diffDays = Math.round((currTime - prevTime) / 86_400_000);
      if (diffDays !== 1) {
        ctx.addIssue({
          code: 'custom',
          path: ['dailyRankings', i, 'date'],
          message: `Expected 7 consecutive calendar dates, but '${curr.date}' does not immediately follow '${prev.date}'`,
        });
      }
    }
  });
export type ActivityRankingResponse = z.infer<typeof ActivityRankingResponseSchema>;

export const AmbiguousLocationResponseSchema = z.object({
  code: z.literal('AMBIGUOUS_LOCATION'),
  message: z.string().min(5),
  query: z.string().min(1),
  matches: z.array(LocationMatchSchema).min(2),
});
export type AmbiguousLocationResponse = z.infer<typeof AmbiguousLocationResponseSchema>;

export const ApiErrorCodeSchema = z.enum([
  'INVALID_QUERY',
  'LOCATION_NOT_FOUND',
  'UPSTREAM_WEATHER_UNAVAILABLE',
  'UPSTREAM_WEATHER_TIMEOUT',
  'UPSTREAM_DATA_INVALID',
]);
export type ApiErrorCode = z.infer<typeof ApiErrorCodeSchema>;

export const ApiErrorResponseSchema = z.object({
  error: z.object({
    code: ApiErrorCodeSchema,
    message: z.string().min(5),
    retryable: z.boolean(),
  }),
});
export type ApiErrorResponse = z.infer<typeof ApiErrorResponseSchema>;
