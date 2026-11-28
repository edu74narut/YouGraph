import { fileURLToPath } from 'node:url';
import { defineConfig } from '@playwright/test';

const baseURL = 'http://127.0.0.1:4173';

export default defineConfig({
  testDir: '.',
  use: { baseURL, browserName: 'chromium', trace: 'retain-on-failure' },
  webServer: {
    command: 'pnpm start',
    cwd: fileURLToPath(new URL('../../', import.meta.url)),
    env: { HOST: '127.0.0.1', PORT: '4173', NODE_ENV: 'production', APP_ORIGIN: baseURL },
    url: `${baseURL}/api/health/live`,
    reuseExistingServer: false,
    timeout: 30_000,
  },
});
