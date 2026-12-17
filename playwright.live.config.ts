import { defineConfig } from '@playwright/test';
import { ANSWER_TIME_LIMIT_MS } from './app/shared/api-contract.ts';
import base, { allureReporter, runInfoReporter } from './playwright.config.ts';
import { requestsPerMinute, runsPerQuestion } from './tests/support/live-settings.ts';
import { repeatedQuestions } from './tests/support/repeated-cases.ts';

// Set after the base configuration, which sets simulated. None of the imports above reads the mode,
// so every module that does, here and in the workers, sees live.
process.env['CHAT_RUN_MODE'] = 'live';
process.env['ALLURE_LABEL_mode'] = 'live';

// Read here, so a value outside 1 to 5 stops the run before the server starts or any request is sent.
const runs = runsPerQuestion();
const pacingIntervalMs = 60_000 / requestsPerMinute();

// Pacing counts from the start of the previous request, so a request takes the answer limit or the
// pacing interval, whichever is longer, never both. With 5 runs at 12 a minute this is about 65
// minutes, below the 75 minute job limit, so the report is still uploaded.
const requests = repeatedQuestions.length * runs;
const globalTimeout = requests * Math.max(ANSWER_TIME_LIMIT_MS.live, pacingIntervalMs) + 10 * 60_000;

const baseServer = base.webServer;
if (baseServer === undefined || Array.isArray(baseServer)) {
  throw new Error('The base configuration must start exactly one web server.');
}

export default defineConfig({
  ...base,
  // One request at a time, so the pacing of one worker paces the whole run.
  workers: 1,
  // A retry spends quota and hides nothing: live results are rates.
  retries: 0,
  globalTimeout,
  // runs.json already holds every run, so a trace adds only another zip to search for the key.
  use: { ...base.use, trace: 'off' },
  reporter: [['list'], ['html', { open: 'never' }], allureReporter, runInfoReporter, ['./tests/support/repeated-reporter.ts']],
  webServer: {
    ...baseServer,
    // The only test command that reads .env. A variable already set in the shell wins over the file.
    command: 'npm run start:env',
    env: { ...baseServer.env, CHAT_PROVIDER: 'live' },
  },
  projects: base.projects?.filter(({ name }) => name === 'setup' || name === 'repeated'),
});
