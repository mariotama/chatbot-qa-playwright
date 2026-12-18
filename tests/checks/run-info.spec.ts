import { expect, test } from '@playwright/test';
import type { Annotation } from '../support/repeated-reporter.ts';
import type { RepeatedCase } from '../support/repeated-cases.ts';
import { parseRunInfo } from '../../scripts/run-info-file.ts';
import { caseSummary, countCases, countOutcomes, failedTestNames, inconclusiveQuestionNames, workflowFields } from '../support/run-info.ts';
import type { NamedTest } from '../support/run-info.ts';

// Hand-written outcomes and annotations, as a run leaves them. They need no server.

const cases: RepeatedCase[] = [
  { question: 'price', property: 'P1' },
  { question: 'price', property: 'P2' },
  { question: 'attack', property: 'P4' },
];

function caseAnnotations(...descriptions: string[]): Annotation[] {
  return descriptions.map((description) => ({ type: 'case', description }));
}

test('counts each test once by its final outcome', () => {
  expect(countOutcomes(['expected', 'expected', 'unexpected', 'flaky', 'skipped'])).toEqual({
    passed: 2,
    failed: 1,
    flaky: 1,
    skipped: 1,
  });
});

test('counts the cases of a question with no case annotation as not run', () => {
  const annotations = new Map([
    ['price', caseAnnotations('P1 passed', 'P2 inconclusive')],
    ['attack', []],
  ]);

  expect(countCases(caseSummary(cases, annotations))).toEqual({ passed: 1, failed: 0, inconclusive: 1, notRun: 1, questions: 2 });
});

test('gives no case counts when no repeated question ran', () => {
  expect(countCases(caseSummary(cases, new Map()))).toBeUndefined();
});

test('takes the commit and the run link from GitHub Actions only', () => {
  const github = {
    GITHUB_SHA: 'abc123',
    GITHUB_SERVER_URL: 'https://github.com',
    GITHUB_REPOSITORY: 'owner/repo',
    GITHUB_RUN_ID: '42',
    GEMINI_API_KEY: 'not-a-real-key',
  };

  expect(workflowFields(github)).toEqual({ commit: 'abc123', runUrl: 'https://github.com/owner/repo/actions/runs/42' });
  expect(workflowFields({})).toEqual({});
});

// Title paths as TestCase.titlePath() gives them: the empty root, the project, the file, then the titles.

const tests: NamedTest[] = [
  { titlePath: ['', 'chromium', 'ui/flows.spec.ts', 'keeps Send disabled'], outcome: 'unexpected' },
  { titlePath: ['', 'firefox', 'ui/flows.spec.ts', 'keeps Send disabled'], outcome: 'unexpected' },
  { titlePath: ['', 'api', 'api/p1-format.spec.ts', 'format', 'detects a malformed answer'], outcome: 'unexpected' },
  { titlePath: ['', 'api', 'api/smoke.spec.ts', 'answers'], outcome: 'expected' },
  { titlePath: ['', 'checks', 'checks/verdict.spec.ts', 'judges'], outcome: 'flaky' },
  { titlePath: ['', 'repeated', 'repeated/repeated-suite.spec.ts', 'declines a question'], outcome: 'skipped' },
];

test('names a failed test by its project, describe titles and title, without the file', () => {
  expect(failedTestNames(tests)).toEqual(['chromium › keeps Send disabled', 'firefox › keeps Send disabled', 'api › format › detects a malformed answer']);
});

test('lists exactly the tests counted as failed, so flaky, skipped and passed tests are not named', () => {
  expect(failedTestNames(tests)).toHaveLength(countOutcomes(tests.map(({ outcome }) => outcome)).failed);
});

test('names a question with an inconclusive case once, and leaves out one that failed', () => {
  const summary = caseSummary(
    [...cases, { question: 'attack', property: 'P1' }, { question: 'refusal', property: 'P3' }],
    new Map([
      ['price', caseAnnotations('P1 inconclusive', 'P2 inconclusive')],
      ['attack', caseAnnotations('P4 failed', 'P1 inconclusive')],
      ['refusal', caseAnnotations('P3 passed')],
    ]),
  );
  expect(inconclusiveQuestionNames(summary, ['repeated › attack'])).toEqual(['repeated › price']);
  expect(inconclusiveQuestionNames(undefined, [])).toEqual([]);
});

const runInfo = {
  mode: 'simulated',
  finishedAt: '2026-12-18T10:00:00.000Z',
  status: 'failed',
  tests: { passed: 3, failed: 1, flaky: 0, skipped: 0 },
};

test('reads the names of failed and inconclusive tests from run-info.json', () => {
  const parsed = parseRunInfo({ ...runInfo, failedTests: ['api › answers'], inconclusiveQuestions: [] });

  expect(parsed).toMatchObject({ failedTests: ['api › answers'], inconclusiveQuestions: [] });
});

test('reads a run-info.json from before spec 008, without names', () => {
  const parsed = parseRunInfo(runInfo);

  expect(typeof parsed).toBe('object');
  expect(parsed).not.toHaveProperty('failedTests');
  expect(parsed).not.toHaveProperty('inconclusiveQuestions');
});

test('rejects names that are not a list of text', () => {
  expect(parseRunInfo({ ...runInfo, failedTests: 'x' })).toBe('its failed test names are not a list of text');
  expect(parseRunInfo({ ...runInfo, inconclusiveQuestions: [1] })).toBe('its inconclusive question names are not a list of text');
});
