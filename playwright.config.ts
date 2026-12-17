import { defineConfig, devices } from '@playwright/test';
import type { ReporterDescription } from '@playwright/test';
import { ALLURE_RESULTS_DIR } from './tests/support/clear-allure-results.ts';

// The mode of the run comes from the configuration, not from a variable left in the shell (spec 002).
// Workers inherit it. The live configuration sets live after importing this one.
process.env['CHAT_RUN_MODE'] = 'simulated';
// The Allure reporter turns every ALLURE_LABEL_* variable into a label of every test, so each test in
// the report says which mode it ran in (spec 006). The live configuration sets live in the same way.
process.env['ALLURE_LABEL_mode'] = 'simulated';

const port = Number(process.env['TEST_PORT'] ?? 3100);
const baseURL = `http://127.0.0.1:${port}`;
const inCi = Boolean(process.env['CI']);

// No environmentInfo option: without it the reporter writes no environment data of its own (plan 006).
// Writes test-results/run-info.json, which names the mode, the run and its counts for the report and the site.
export const runInfoReporter: ReporterDescription = ['./tests/support/run-info-reporter.ts'];

export const allureReporter: ReporterDescription = ['allure-playwright', { resultsDir: ALLURE_RESULTS_DIR, detail: true, suiteTitle: true }];

export default defineConfig({
  fullyParallel: true,
  forbidOnly: inCi,
  retries: inCi ? 1 : 0,
  // A test that passes only on retry fails the run (principle 12).
  failOnFlakyTests: inCi,
  // Playwright's check for a busy port has no time limit of its own, so a port held by a
  // server that never answers would hang the run. This also fires before the 15 minute job
  // limit in CI, so the report is still uploaded.
  globalTimeout: 10 * 60_000,
  globalSetup: './tests/support/clear-allure-results.ts',
  reporter: [['list'], ['html', { open: 'never' }], allureReporter, runInfoReporter],
  use: {
    baseURL,
    trace: 'retain-on-first-failure',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'npm start',
    url: `${baseURL}/api/health`,
    // A server started by hand could be in another mode or run old code.
    reuseExistingServer: false,
    // Set explicitly, so a variable left in the shell cannot change the mode of a run.
    env: { CHAT_PROVIDER: 'simulated', PORT: String(port) },
    timeout: 60_000,
  },
  projects: [
    { name: 'setup', testDir: 'tests/support', testMatch: /.*\.setup\.ts/ },
    // The check examples read hand-written text and send no request, so they skip the mode check.
    { name: 'checks', testDir: 'tests/checks' },
    { name: 'api', testDir: 'tests/api', dependencies: ['setup'] },
    // The live provider against a local stand-in for Gemini. These tests start their own servers.
    { name: 'provider', testDir: 'tests/provider' },
    // Each question several times, judged as rates. In simulated mode it proves the runner and the verdicts.
    // The page questions need a browser (spec 005). API tests never ask for a page, so none starts for them.
    { name: 'repeated', testDir: 'tests/repeated', use: { ...devices['Desktop Chrome'] }, dependencies: ['setup'] },
    { name: 'chromium', testDir: 'tests/ui', use: { ...devices['Desktop Chrome'] }, dependencies: ['setup'] },
    { name: 'firefox', testDir: 'tests/ui', use: { ...devices['Desktop Firefox'] }, dependencies: ['setup'] },
    { name: 'webkit', testDir: 'tests/ui', use: { ...devices['Desktop Safari'] }, dependencies: ['setup'] },
  ],
});
