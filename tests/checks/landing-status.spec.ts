import { expect, test } from '@playwright/test';
import { blockStatus, hasOldLiveResults } from '../../scripts/site/landing-status.ts';
import type { CaseCounts, RunInfo } from '../support/run-info.ts';

// Hand-written run info, one change from a clean run per example. Each row of the status table in
// spec 008 has its example, named after it.

const liveCases: CaseCounts = { passed: 140, failed: 0, inconclusive: 0, notRun: 0, questions: 44 };

const liveWithoutCases: RunInfo = {
  mode: 'live',
  finishedAt: '2026-12-21T06:20:00.000Z',
  status: 'passed',
  tests: { passed: 45, failed: 0, flaky: 0, skipped: 0 },
  live: { model: 'gemini-3.5-flash-lite', runsPerQuestion: 5, requestsPerMinute: 12 },
};

const live: RunInfo = { ...liveWithoutCases, cases: liveCases };

const simulated: RunInfo = {
  mode: 'simulated',
  finishedAt: '2026-12-20T10:00:00.000Z',
  status: 'passed',
  tests: { passed: 416, failed: 0, flaky: 0, skipped: 0 },
};

test.describe('rows of the status table', () => {
  test('either mode: no report when no run is available', () => {
    expect(blockStatus('live', undefined)).toBe('no-report');
    expect(blockStatus('simulated', undefined)).toBe('no-report');
  });

  test('live: failures when a case failed', () => {
    expect(blockStatus('live', { ...live, status: 'failed', cases: { ...liveCases, passed: 139, failed: 1 } })).toBe('failures');
  });

  test('live: failures when a test failed outside the cases', () => {
    expect(blockStatus('live', { ...live, status: 'failed', tests: { ...live.tests, failed: 1 } })).toBe('failures');
  });

  test('simulated: failures when a test failed', () => {
    expect(blockStatus('simulated', { ...simulated, status: 'failed', tests: { ...simulated.tests, failed: 1 } })).toBe('failures');
  });

  test('either mode: incomplete when the run timed out or was interrupted, with no failure', () => {
    expect(blockStatus('live', { ...live, status: 'timedout' })).toBe('incomplete');
    expect(blockStatus('simulated', { ...simulated, status: 'timedout' })).toBe('incomplete');
    expect(blockStatus('simulated', { ...simulated, status: 'interrupted' })).toBe('incomplete');
  });

  test('live: incomplete when a case is inconclusive or did not run', () => {
    expect(blockStatus('live', { ...live, cases: { ...liveCases, passed: 139, inconclusive: 1 } })).toBe('incomplete');
    expect(blockStatus('live', { ...live, cases: { ...liveCases, passed: 139, notRun: 1 } })).toBe('incomplete');
  });

  test('live: incomplete when the run has no cases at all', () => {
    expect(blockStatus('live', liveWithoutCases)).toBe('incomplete');
    expect(blockStatus('live', { ...live, cases: { passed: 0, failed: 0, inconclusive: 0, notRun: 0, questions: 0 } })).toBe('incomplete');
  });

  test('simulated: needs attention when a test is flaky or skipped', () => {
    expect(blockStatus('simulated', { ...simulated, tests: { ...simulated.tests, flaky: 1 } })).toBe('needs-attention');
    expect(blockStatus('simulated', { ...simulated, tests: { ...simulated.tests, skipped: 1 } })).toBe('needs-attention');
  });

  test('simulated: needs attention when the run has no tests at all', () => {
    expect(blockStatus('simulated', { ...simulated, tests: { passed: 0, failed: 0, flaky: 0, skipped: 0 } })).toBe('needs-attention');
  });

  test('either mode: all passed when the run finished normally and every case or test passed', () => {
    expect(blockStatus('live', live)).toBe('all-passed');
    expect(blockStatus('simulated', simulated)).toBe('all-passed');
  });
});

test('puts a failure before a run that timed out', () => {
  expect(blockStatus('live', { ...live, status: 'timedout', cases: { ...liveCases, failed: 1, notRun: 3 } })).toBe('failures');
});

test('shows needs attention for a failed run with a flaky test, as failOnFlakyTests leaves it', () => {
  expect(blockStatus('simulated', { ...simulated, status: 'failed', tests: { ...simulated.tests, flaky: 1 } })).toBe('needs-attention');
});

test('never shows all passed for a failed run with clean counts', () => {
  expect(blockStatus('simulated', { ...simulated, status: 'failed' })).toBe('incomplete');
  expect(blockStatus('live', { ...live, status: 'failed' })).toBe('incomplete');
});

test.describe('old live results note', () => {
  const day = 24 * 60 * 60 * 1000;
  const after = (iso: string, ms: number): string => new Date(Date.parse(iso) + ms).toISOString();
  const unpublished = (createdAt: string) => ({ createdAt, url: 'https://github.com/owner/repo/actions/runs/9' });

  test('shows no note at exactly 8 days, and a note just after', () => {
    expect(hasOldLiveResults({ info: live }, after(live.finishedAt, 8 * day))).toBe(false);
    expect(hasOldLiveResults({ info: live }, after(live.finishedAt, 8 * day + 1))).toBe(true);
  });

  test('shows no note without a live report', () => {
    expect(hasOldLiveResults({}, after(live.finishedAt, 30 * day))).toBe(false);
    expect(hasOldLiveResults({ unpublished: unpublished(live.finishedAt) }, after(live.finishedAt, 30 * day))).toBe(false);
  });

  test('counts from a newer run that was not published', () => {
    const builtAt = after(live.finishedAt, 10 * day);

    // The published run is 10 days old, the newer one 2 days.
    expect(hasOldLiveResults({ info: live, unpublished: unpublished(after(live.finishedAt, 8 * day)) }, builtAt)).toBe(false);
    // Both more than 8 days old.
    expect(hasOldLiveResults({ info: live, unpublished: unpublished(after(live.finishedAt, 1 * day)) }, builtAt)).toBe(true);
    // Exactly 8 days after the newer run, while the published one is 10 days old.
    expect(hasOldLiveResults({ info: live, unpublished: unpublished(after(live.finishedAt, 2 * day)) }, builtAt)).toBe(false);
  });
});
