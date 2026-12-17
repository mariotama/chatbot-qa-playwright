import type { FullResult, TestCase } from '@playwright/test/reporter';
import type { ChatMode } from '../../app/shared/api-contract.ts';
import { summarise } from './repeated-reporter.ts';
import type { Annotation } from './repeated-reporter.ts';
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
 * The case counts of the repeated suite, from the same `summarise` that prints them, so the site and
 * the printed summary cannot differ. Nothing when no repeated question was in the run.
 */
export function countCases(cases: readonly RepeatedCase[], annotations: ReadonlyMap<string, readonly Annotation[]>): CaseCounts | undefined {
  if (annotations.size === 0) {
    return undefined;
  }
  const { passed, failed, inconclusive, notRun, questions } = summarise(cases, annotations);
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
