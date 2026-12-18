// The status of each block of the landing page and its old results note (spec 008). Pure, so every
// row of the status table has a check example.
import type { RunInfo } from '../../tests/support/run-info.ts';
// Type only, so there is no import cycle at run time: the page imports this file.
import type { ModeBlock } from './landing-page.ts';

export type BlockStatus = 'no-report' | 'failures' | 'incomplete' | 'needs-attention' | 'all-passed';

/** A week and a day: one weekly run may be late, two missed runs are noticed. */
export const OLD_LIVE_RESULTS_MS = 8 * 24 * 60 * 60 * 1000;

/**
 * The status of a block. The rows of the spec's table are read top to bottom, and the first that
 * holds gives the status, so a failure outweighs everything else.
 */
export function blockStatus(mode: 'live' | 'simulated', info: RunInfo | undefined): BlockStatus {
  if (info === undefined) {
    return 'no-report';
  }
  const { tests, cases } = info;
  // A live test can fail outside the cases, for example while it prepares a question.
  if (tests.failed > 0 || (mode === 'live' && cases !== undefined && cases.failed > 0)) {
    return 'failures';
  }
  if (info.status === 'timedout' || info.status === 'interrupted') {
    return 'incomplete';
  }
  if (mode === 'live' && (cases === undefined || cases.questions === 0 || cases.inconclusive + cases.notRun > 0)) {
    return 'incomplete';
  }
  // In simulated mode a failed or inconclusive case already fails its test, so only the tests count.
  if (mode === 'simulated' && (tests.flaky + tests.skipped > 0 || tests.passed + tests.failed + tests.flaky + tests.skipped === 0)) {
    return 'needs-attention';
  }
  if (info.status === 'passed') {
    return 'all-passed';
  }
  // A guard: the known ways to a failed status with clean counts are caught above. "All passed"
  // never shows for a status other than passed, and this is the run that did not finish normally.
  return 'incomplete';
}

/**
 * Whether the live block notes that the weekly run may have stopped. The 8 days count from the most
 * recent live run, published or not: a newer run that left no results shows that the weekly run has
 * not stopped, and its own note explains it (plan 008, the owner's decision).
 */
export function hasOldLiveResults({ info, unpublished }: Pick<ModeBlock, 'info' | 'unpublished'>, builtAt: string): boolean {
  if (info === undefined || info.mode !== 'live') {
    return false;
  }
  const latest = Math.max(Date.parse(info.finishedAt), unpublished === undefined ? Number.NEGATIVE_INFINITY : Date.parse(unpublished.createdAt));
  return Date.parse(builtAt) - latest > OLD_LIVE_RESULTS_MS;
}
