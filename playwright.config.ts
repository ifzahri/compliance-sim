import { defineConfig } from '@playwright/test';

// Separate ports and state file, so tests never touch your own progress.
const env = {
  PORT: '4610',
  WEB_PORT: '5183',
  STATE_FILE: 'test-results/e2e-state.json',
  TENANT_SIZE: 'none',
};

export default defineConfig({
  testDir: 'e2e',
  workers: 1,
  timeout: 45_000,
  use: {
    baseURL: 'http://127.0.0.1:5183',
    channel: process.env.CI ? undefined : 'chrome',
    viewport: { width: 1440, height: 900 },
    screenshot: 'only-on-failure',
  },
  webServer: [
    { command: 'npx tsx apps/api/src/main.ts', url: 'http://127.0.0.1:4610/api/controls', env },
    // The production build, so the content security policy is tested too.
    {
      command: 'npm run build && npm run preview -w @sandbox/web',
      url: 'http://127.0.0.1:5183',
      env,
    },
  ],
});
