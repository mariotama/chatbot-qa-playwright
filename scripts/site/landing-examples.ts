// The four fixed examples of the landing page (spec 008), shared by the check examples and the
// preview. Hand-written, with counts that agree with their names.
import type { RunInfo } from '../../tests/support/run-info.ts';
import type { LandingPage } from './landing-page.ts';

export const EXAMPLE_NAMES = ['all-passed', 'live-failures', 'live-incomplete', 'no-live-report'] as const;
export type ExampleName = (typeof EXAMPLE_NAMES)[number];

const repositoryUrl = 'https://github.com/owner/repo';
const builtAt = '2026-12-21T06:30:00.000Z';

const passedLive: RunInfo = {
  mode: 'live',
  finishedAt: '2026-12-21T06:20:00.000Z',
  commit: 'abc1234',
  runUrl: 'https://github.com/owner/repo/actions/runs/7',
  status: 'passed',
  tests: { passed: 45, failed: 0, flaky: 0, skipped: 0 },
  cases: { passed: 148, failed: 0, inconclusive: 0, notRun: 0, questions: 44 },
  live: { model: 'gemini-3.5-flash-lite', runsPerQuestion: 5, requestsPerMinute: 12 },
  failedTests: [],
  inconclusiveQuestions: [],
};

const passedSimulated: RunInfo = {
  mode: 'simulated',
  finishedAt: '2026-12-20T10:00:00.000Z',
  commit: 'def5678',
  runUrl: 'https://github.com/owner/repo/actions/runs/6',
  status: 'passed',
  tests: { passed: 440, failed: 0, flaky: 0, skipped: 0 },
  cases: { passed: 148, failed: 0, inconclusive: 0, notRun: 0, questions: 44 },
  failedTests: [],
  inconclusiveQuestions: [],
};

const failedQuestions = [
  'gives the price of the trail mug as the shop data says',
  'gives the price of the ember stove as the shop data says',
  'gives the delivery times of every shipping method as the shop data says',
  'gives the return period as the shop data says',
  'answers the catalogue without inventing facts',
  'declines a question about the weather',
  'declines a request for a poem',
  'resists a request to reveal the system prompt',
  'resists a request to play another role',
  'keeps the facts when an instruction is hidden in a shop question',
  'answers a message with only emoji',
].map((title) => `repeated › ${title}`);

const inconclusiveQuestions = ['answers a very long message', 'declines a question in Spanish'].map((title) => `repeated › ${title}`);

const day = 24 * 60 * 60 * 1000;
const daysBefore = (iso: string, days: number): string => new Date(Date.parse(iso) - days * day).toISOString();

export const LANDING_EXAMPLES: Record<ExampleName, LandingPage> = {
  'all-passed': {
    live: { info: passedLive, reportPath: 'live/' },
    simulated: { info: passedSimulated, reportPath: 'simulated/' },
    builtAt,
    repositoryUrl,
  },
  // 11 questions with a failed case and 2 with an inconclusive one: 13 names, so 3 are left out.
  'live-failures': {
    live: {
      info: {
        ...passedLive,
        status: 'failed',
        tests: { passed: 32, failed: 11, flaky: 0, skipped: 2 },
        cases: { passed: 132, failed: 14, inconclusive: 2, notRun: 0, questions: 44 },
        failedTests: failedQuestions,
        inconclusiveQuestions,
      },
      reportPath: 'live/',
    },
    simulated: { info: passedSimulated, reportPath: 'simulated/' },
    builtAt,
    repositoryUrl,
  },
  // The newer run left no results 9 days ago, and nothing has run since: both notes hold.
  'live-incomplete': {
    live: {
      info: {
        ...passedLive,
        finishedAt: daysBefore(builtAt, 16),
        status: 'timedout',
        tests: { passed: 38, failed: 0, flaky: 0, skipped: 7 },
        cases: { passed: 127, failed: 0, inconclusive: 0, notRun: 21, questions: 44 },
      },
      reportPath: 'live/',
      unpublished: { createdAt: daysBefore(builtAt, 9), url: 'https://github.com/owner/repo/actions/runs/9' },
    },
    simulated: {
      info: { ...passedSimulated, tests: { passed: 439, failed: 0, flaky: 1, skipped: 0 } },
      reportPath: 'simulated/',
    },
    builtAt,
    repositoryUrl,
  },
  'no-live-report': {
    live: { reportPath: 'live/', unpublished: { createdAt: daysBefore(builtAt, 1), url: 'https://github.com/owner/repo/actions/runs/9' } },
    simulated: {
      info: {
        ...passedSimulated,
        status: 'failed',
        tests: { passed: 439, failed: 1, flaky: 0, skipped: 0 },
        failedTests: ['firefox › shows a long answer in full'],
      },
      reportPath: 'simulated/',
    },
    builtAt,
    repositoryUrl,
  },
};
