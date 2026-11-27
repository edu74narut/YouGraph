import { z } from 'zod';

export const livenessSchema = z.strictObject({
  service: z.literal('yougraph-api'),
  status: z.literal('ok'),
});

export const readinessSchema = z.discriminatedUnion('database', [
  livenessSchema.extend({ database: z.literal('available') }),
  livenessSchema.extend({
    status: z.literal('unavailable'),
    database: z.literal('unavailable'),
  }),
]);

export type Readiness = z.infer<typeof readinessSchema>;

export const apiErrorSchema = z.strictObject({
  error: z.enum(['not_found', 'internal_error']),
});
