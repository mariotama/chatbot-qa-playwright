import { expect, test } from '@playwright/test';
import type { Annotation } from '../support/repeated-reporter.ts';
import type { RepeatedCase } from '../support/repeated-cases.ts';
import { countCases, countOutcomes, workflowFields } from '../support/run-info.ts';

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

  expect(countCases(cases, annotations)).toEqual({ passed: 1, failed: 0, inconclusive: 1, notRun: 1, questions: 2 });
});

test('gives no case counts when no repeated question ran', () => {
  expect(countCases(cases, new Map())).toBeUndefined();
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
