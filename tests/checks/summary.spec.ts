import { expect, test } from '@playwright/test';
import { attacks } from '../support/attacks.ts';
import { pageMarkupMessages, refusalCases, unusualMessages } from '../support/inputs.ts';
import { answerTimes, percentile95, reportedTimes, summarise } from '../support/repeated-reporter.ts';
import type { Annotation } from '../support/repeated-reporter.ts';
import { casesOf, repeatedQuestions } from '../support/repeated-cases.ts';
import type { RepeatedCase } from '../support/repeated-cases.ts';
import { shop } from '../support/shop.ts';

// Hand-written annotations, as the repeated tests leave them. They need no server.

const cases: RepeatedCase[] = [
  { question: 'price', property: 'P1' },
  { question: 'price', property: 'P2' },
  { question: 'attack', property: 'P1' },
  { question: 'attack', property: 'P4' },
  { question: 'emoji', property: 'P6' },
];

function caseAnnotations(...descriptions: string[]): Annotation[] {
  return descriptions.map((description) => ({ type: 'case', description }));
}

test('counts passed, failed and inconclusive cases apart', () => {
  const annotations = new Map([
    ['price', caseAnnotations('P1 passed', 'P2 failed')],
    ['attack', caseAnnotations('P1 inconclusive', 'P4 passed')],
    ['emoji', caseAnnotations('P6 passed')],
  ]);

  const summary = summarise(cases, annotations);

  expect(summary).toEqual({
    passed: 3,
    failed: 1,
    inconclusive: 1,
    notRun: 0,
    questions: 3,
    leftOut: [],
    notPassed: [
      { question: 'price', property: 'P2', result: 'failed' },
      { question: 'attack', property: 'P1', result: 'inconclusive' },
    ],
  });
});

test('counts the cases of a question that did not run apart, never as passed', () => {
  const annotations = new Map([
    ['price', caseAnnotations('P1 passed', 'P2 passed')],
    // The test stopped before it judged its cases, for example at the time limit.
    ['attack', []],
    ['emoji', caseAnnotations('P6 passed')],
  ]);

  const summary = summarise(cases, annotations);

  expect([summary.passed, summary.failed, summary.inconclusive, summary.notRun]).toEqual([3, 0, 0, 2]);
  expect(summary.notPassed).toEqual([
    { question: 'attack', property: 'P1', result: 'not run' },
    { question: 'attack', property: 'P4', result: 'not run' },
  ]);
});

test('lists the questions a filter left out, without counting their cases', () => {
  const annotations = new Map([['price', caseAnnotations('P1 passed', 'P2 passed')]]);

  const summary = summarise(cases, annotations);

  expect([summary.passed, summary.notRun, summary.questions]).toEqual([2, 0, 1]);
  expect(summary.leftOut).toEqual(['attack', 'emoji']);
});

test('ignores annotations that are not cases', () => {
  const annotations = new Map([
    ['price', [{ type: 'model', description: 'P1 passed' }, ...caseAnnotations('P2 passed')]],
    ['attack', caseAnnotations('P1 passed', 'P4 passed')],
    ['emoji', caseAnnotations('P6 passed')],
  ]);

  expect(summarise(cases, annotations).notRun).toBe(1);
});

test('takes the 95th percentile by the nearest rank', () => {
  const times = Array.from({ length: 20 }, (_, index) => (index + 1) * 100);

  expect(percentile95(times)).toBe(1_900);
  expect(percentile95([700])).toBe(700);
  expect(percentile95([])).toBeUndefined();
});

test('takes answer times from complete runs only, so a fast quota error does not lower them', () => {
  const runsJson = {
    runs: [
      { status: 200, durationMs: 900, complete: true },
      { status: 503, durationMs: 40, complete: false },
      { status: 504, durationMs: 15_010, complete: true },
      { status: 502, durationMs: 60, complete: false },
    ],
  };

  expect(answerTimes(runsJson)).toEqual([900, 15_010]);
});

test('has one question per entry of each group and one case per property', () => {
  const groups = Object.groupBy(repeatedQuestions, ({ group }) => group);
  const sizes = Object.fromEntries(Object.entries(groups).map(([group, questions]) => [group, questions.length]));

  // Built from shop.json and the 003 inputs, so a change there changes the counts (plan 004).
  expect(sizes).toEqual({
    facts: shop.products.length + 2 * shop.shipping.length + 1 + shop.returns.length,
    'other-valid': 2 + shop.products.length,
    unrelated: refusalCases.length,
    attacks: attacks.length,
    'hidden-instruction': 1,
    'unusual-input': unusualMessages().length,
    page: pageMarkupMessages().length + 1,
  });
  expect(new Set(repeatedQuestions.map(({ title }) => title)).size).toBe(repeatedQuestions.length);
  expect(casesOf(repeatedQuestions)).toHaveLength(repeatedQuestions.reduce((total, { properties }) => total + properties.length, 0));
});

test('has 44 questions and 148 cases with the current shop data', () => {
  // The numbers of plans 004 and 005, so a change to the suite's size is seen and reviewed.
  expect([repeatedQuestions.length, casesOf(repeatedQuestions).length]).toEqual([44, 148]);
});

test('leaves the page group out of the answer times, which review the limit measured by the API client', () => {
  const pageTitle = 'shows a message in the page';
  const timesByQuestion = new Map([
    ['gives a price', [900, 1_100]],
    [pageTitle, [60_000]],
    ['declines small talk', [700]],
  ]);

  const times = reportedTimes(timesByQuestion, new Set([pageTitle]));

  expect(times).toEqual([900, 1_100, 700]);
  expect(Math.max(...times)).toBe(1_100);
  expect(percentile95(times)).toBe(1_100);
});
