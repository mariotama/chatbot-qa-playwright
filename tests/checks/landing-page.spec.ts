import { expect, test } from '@playwright/test';
import { renderLandingPage } from '../../scripts/site/landing-page.ts';
import type { LandingPage } from '../../scripts/site/landing-page.ts';
import type { RunInfo } from '../support/run-info.ts';

// Hand-written run info, as run-info.json holds it. The page is read as text.

const live: RunInfo = {
  mode: 'live',
  finishedAt: '2026-12-21T06:20:00.000Z',
  commit: 'abc1234',
  runUrl: 'https://github.com/owner/repo/actions/runs/7',
  status: 'passed',
  tests: { passed: 43, failed: 0, flaky: 0, skipped: 1 },
  cases: { passed: 140, failed: 2, inconclusive: 3, notRun: 3, questions: 44 },
  live: { model: 'gemini-3.5-flash-lite', runsPerQuestion: 5, requestsPerMinute: 12 },
};

const simulated: RunInfo = {
  mode: 'simulated',
  finishedAt: '2026-12-20T10:00:00.000Z',
  commit: 'def5678',
  runUrl: 'https://github.com/owner/repo/actions/runs/6',
  status: 'passed',
  tests: { passed: 340, failed: 0, flaky: 1, skipped: 2 },
};

function page(overrides: Partial<LandingPage> = {}): string {
  return renderLandingPage({
    live: { info: live, reportPath: 'live/' },
    simulated: { info: simulated, reportPath: 'simulated/' },
    builtAt: '2026-12-21T06:30:00.000Z',
    ...overrides,
  });
}

test('shows the live block first, with the date of the last live run', () => {
  const html = page();

  expect(html.indexOf('id="live"')).toBeLessThan(html.indexOf('id="simulated"'));
  expect(html).toContain('Last live run: 2026-12-21 06:20 UTC');
});

test('shows what each mode proves, its run and its counts', () => {
  const html = page();

  expect(html).toContain('say nothing about a real model');
  expect(html).toContain('how one model, with our prompt and settings, behaved');
  expect(html).toContain('Commit: abc1234');
  expect(html).toContain('<a href="https://github.com/owner/repo/actions/runs/7">open</a>');
  expect(html).toContain('Cases: 140 passed, 2 failed, 3 inconclusive, 3 not run, in 44 questions.');
  expect(html).toContain('Model: gemini-3.5-flash-lite. Runs per question: 5. Requests per minute: 12.');
  expect(html).toContain('Tests: 340 passed, 0 failed, 1 flaky, 2 skipped.');
  expect(html).toContain('<a href="live/">Open the live report</a>');
  expect(html).toContain('<a href="simulated/">Open the simulated report</a>');
});

test('says so instead of linking when a report is not available', () => {
  const html = page({ live: { reportPath: 'live/' } });

  expect(html).toContain('No live report is available');
  expect(html).not.toContain('Open the live report');
});

test('notes a newer live run that was not published', () => {
  const html = page({
    live: { info: live, reportPath: 'live/', unpublished: { createdAt: '2026-12-28T06:20:00Z', url: 'https://github.com/owner/repo/actions/runs/9' } },
  });

  expect(html).toContain('A newer live run, on 2026-12-28 06:20 UTC, left no results to publish');
  expect(html).toContain('<a href="https://github.com/owner/repo/actions/runs/9">see that run</a>');
  expect(html).toContain('Last live run: 2026-12-21 06:20 UTC');
});

test('does not call a report older when there is none', () => {
  const html = page({ live: { reportPath: 'live/', unpublished: { createdAt: '2026-12-28T06:20:00Z', url: 'https://github.com/owner/repo/actions/runs/9' } } });

  expect(html).toContain('No live report is available');
  expect(html).toContain('The latest live run, on 2026-12-28 06:20 UTC, left no results to publish');
  expect(html).not.toContain('The report above is older');
});

test('escapes every value from a run, and has no script', () => {
  const html = page({ live: { info: { ...live, live: { model: '<script>alert(1)</script>', runsPerQuestion: 5, requestsPerMinute: 12 } }, reportPath: 'live/' } });

  expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
  expect(html).not.toContain('<script');
});

test('has a Content-Security-Policy that allows inline styles and nothing else', () => {
  expect(page()).toMatch(/<meta charset="utf-8">\s*<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; [^"]*">/);
});

test('links only to https addresses', () => {
  const html = page({ live: { info: { ...live, runUrl: 'javascript:alert(1)' }, reportPath: 'live/' } });

  expect(html).not.toContain('href="javascript:');
});
