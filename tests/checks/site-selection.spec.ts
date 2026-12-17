import { expect, test } from '@playwright/test';
import { selectRun } from '../../scripts/site/select-runs.ts';
import type { WorkflowRun } from '../../scripts/site/select-runs.ts';

// Hand-written runs, as the GitHub API lists them. They need no network.

const REPOSITORY = 'owner/repo';

function run(id: number, overrides: Partial<WorkflowRun> = {}): WorkflowRun {
  return {
    id,
    event: 'schedule',
    headBranch: 'main',
    headRepository: REPOSITORY,
    createdAt: `2026-12-${String(id).padStart(2, '0')}T06:00:00Z`,
    url: `https://github.com/${REPOSITORY}/actions/runs/${id}`,
    hasResults: true,
    ...overrides,
  };
}

test('publishes the newest run with results', () => {
  expect(selectRun([run(1), run(3), run(2)], 'live', REPOSITORY)).toEqual({ published: run(3) });
});

test('notes a newer live run that left no results', () => {
  const failedSearch = run(4, { hasResults: false });

  expect(selectRun([run(3), failedSearch], 'live', REPOSITORY)).toEqual({ published: run(3), unpublished: failedSearch });
});

test('gives a simulated run without results no note', () => {
  const cancelled = run(4, { event: 'push', hasResults: false });

  expect(selectRun([run(3, { event: 'push' }), cancelled], 'simulated', REPOSITORY)).toEqual({ published: run(3, { event: 'push' }) });
});

test('never publishes a run on another branch, from a fork or with another event', () => {
  const runs = [
    run(1),
    run(5, { headBranch: 'feature/x' }),
    run(6, { headRepository: 'someone/fork' }),
    run(7, { event: 'pull_request' }),
    run(8, { event: 'push' }),
  ];

  expect(selectRun(runs, 'live', REPOSITORY)).toEqual({ published: run(1) });
  expect(selectRun([run(9, { event: 'pull_request' })], 'simulated', REPOSITORY)).toEqual({});
});

test('gives nothing when no run has results', () => {
  expect(selectRun([], 'live', REPOSITORY)).toEqual({});
  expect(selectRun([run(2, { event: 'push', hasResults: false })], 'simulated', REPOSITORY)).toEqual({});
});
