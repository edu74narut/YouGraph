import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['apps/**/test/**/*.test.ts', 'packages/**/src/**/*.test.ts'],
    pool: 'threads',
  },
});
