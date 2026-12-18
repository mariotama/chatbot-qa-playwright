import type { FullResult, TestCase } from '@playwright/test/reporter';
import type { ChatMode } from '../../app/shared/api-contract.ts';
import { summarise } from './repeated-reporter.ts';
import type { Annotation, Summary } from './repeated-reporter.ts';
import type { RepeatedCase } from './repeated-cases.ts';

export type Outcome = ReturnType<TestCase['outcome']>;

export interface TestCounts {
  passed: number;
  failed: number;
  flaky: number;
  skipped: number;
}

export interface CaseCounts {
  passed: number;
  failed: number;
  inconclusive: number;
  notRun: number;
  questions: number;
}

export interface LiveSettings {
  model: string;
  runsPerQuestion: number;
  requestsPerMinute: number;
}

/**
 * What the site and the Allure report know about one run (spec 006). Every field is named here, so
 * nothing else from the environment can reach a published page.
 */
export interface RunInfo {
  mode: ChatMode;
  finishedAt: string;
  commit?: string;
  runUrl?: string;
  status: FullResult['status'];
  tests: TestCounts;
  /** Present whenever the repeated suite ran, in either mode, so the counts can be checked in simulated mode. */
  cases?: CaseCounts;
  /** Present in live mode only. */
  live?: LiveSettings;
  /** Names of the tests whose final outcome is failed, in the run's order. Written since spec 008. */
  failedTests?: string[];
  /** Questions of the repeated suite with an inconclusive case and no failed test. Written since spec 008. */
  inconclusiveQuestions?: string[];
}

/** What the names need from a test: its title path, as `TestCase.titlePath()` gives it, and its outcome. */
export interface NamedTest {
  titlePath: readonly string[];
  outcome: Outcome;
}

const NAME_SEPARATOR = ' › ';
export const REPEATED_PROJECT = 'repeated';

/**
 * A test's name on the site (plan 008): the project, any describe titles and the title, without the
 * empty root and the file. The project stays because the UI tests run in three browsers with the
 * same titles, and a failure in one browser is a different fact from a failure in all three.
 */
export function testName(titlePath: readonly string[]): string {
  const [, project, , ...titles] = titlePath;
  return [project ?? '', ...titles].filter((part) => part !== '').join(NAME_SEPARATOR);
}

/** The names of the failed tests, from the same outcome `countOutcomes` counts as failed. */
export function failedTestNames(tests: readonly NamedTest[]): string[] {
  return tests.filter(({ outcome }) => outcome === 'unexpected').map(({ titlePath }) => testName(titlePath));
}

/**
 * The repeated questions with an inconclusive case, once each, in the order of the cases. A question
 * already in the failed list is left out: with a failed case too, it failed, and is listed as such.
 * None when no repeated question was in the run.
 */
export function inconclusiveQuestionNames(summary: Pick<Summary, 'notPassed'> | undefined, failed: readonly string[]): string[] {
  const names = (summary?.notPassed ?? [])
    .filter(({ result }) => result === 'inconclusive')
    .map(({ question }) => [REPEATED_PROJECT, question].join(NAME_SEPARATOR));
  return [...new Set(names)].filter((name) => !failed.includes(name));
}

/** Counts each test by its final outcome, so a test that passed on retry counts once, as flaky. */
export function countOutcomes(outcomes: readonly Outcome[]): TestCounts {
  const counts: TestCounts = { passed: 0, failed: 0, flaky: 0, skipped: 0 };
  for (const outcome of outcomes) {
    if (outcome === 'expected') {
      counts.passed += 1;
    } else if (outcome === 'unexpected') {
      counts.failed += 1;
    } else if (outcome === 'flaky') {
      counts.flaky += 1;
    } else {
      counts.skipped += 1;
    }
  }
  return counts;
}

/**
 * The summary of the repeated suite, from the same `summarise` that prints it, so the site and the
 * printed summary cannot differ. Nothing when no repeated question was in the run.
 */
export function caseSummary(cases: readonly RepeatedCase[], annotations: ReadonlyMap<string, readonly Annotation[]>): Summary | undefined {
  return annotations.size === 0 ? undefined : summarise(cases, annotations);
}

/** The case counts of a summary, or nothing when no repeated question was in the run. */
export function countCases(summary: Summary | undefined): CaseCounts | undefined {
  if (summary === undefined) {
    return undefined;
  }
  const { passed, failed, inconclusive, notRun, questions } = summary;
  return { passed, failed, inconclusive, notRun, questions };
}

/** The commit and the link to the workflow run, from the variables GitHub Actions sets. Nothing locally. */
export function workflowFields(env: Readonly<Record<string, string | undefined>>): Pick<RunInfo, 'commit' | 'runUrl'> {
  const commit = env['GITHUB_SHA'];
  const server = env['GITHUB_SERVER_URL'];
  const repository = env['GITHUB_REPOSITORY'];
  const runId = env['GITHUB_RUN_ID'];
  return {
    ...(commit ? { commit } : {}),
    ...(server && repository && runId ? { runUrl: `${server}/${repository}/actions/runs/${runId}` } : {}),
  };
}
