import { describe, expect, it } from 'vitest';
import { livenessSchema, readinessSchema } from './index.js';

describe('contratos públicos de saúde', () => {
  it('distingue processo vivo de prontidão do banco', () => {
    const live = { service: 'yougraph-api', status: 'ok' };
    expect(livenessSchema.safeParse(live).success).toBe(true);
    expect(readinessSchema.safeParse(live).success).toBe(false);
  });

  it('rejeita estados contraditórios e detalhes internos', () => {
    const unavailable = {
      service: 'yougraph-api',
      status: 'unavailable',
      database: 'unavailable',
    };
    expect(readinessSchema.safeParse(unavailable).success).toBe(true);
    expect(readinessSchema.safeParse({ ...unavailable, status: 'ok' }).success).toBe(false);
    expect(readinessSchema.safeParse({ ...unavailable, message: 'database host' }).success).toBe(false);
  });
});
