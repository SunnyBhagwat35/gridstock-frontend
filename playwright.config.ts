import { defineConfig, devices } from '@playwright/test';

// The evaluator starts the UI and API itself: no webServer here.
// UI_BASE_URL / BASE_URL: the UI under test. API_BASE_URL: the API (for setup, cleanup and API-level checks).
export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  workers: 1, // tests share one database; run them in order
  retries: 0,
  timeout: 45_000,
  expect: { timeout: 7_000 },
  reporter: [
    ['list'],
    ['json', { outputFile: process.env.PLAYWRIGHT_JSON_OUTPUT_FILE || 'test-results/results.json' }],
  ],
  use: {
    baseURL: process.env.UI_BASE_URL || process.env.BASE_URL || 'http://127.0.0.1:5173',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 860 } } }],
});
