import { expect, test } from '@playwright/test';
import { STYLE_RULES } from '../../scripts/site/landing-colours.ts';
import { EXAMPLE_NAMES, LANDING_EXAMPLES } from '../../scripts/site/landing-examples.ts';
import { MAX_NAMES, renderLandingPage } from '../../scripts/site/landing-page.ts';
import type { LandingPage } from '../../scripts/site/landing-page.ts';
import type { RunInfo } from '../support/run-info.ts';

// Hand-written run info, as run-info.json holds it. The page is read as text, except for the check
// that its classes and the style rules match, which needs a browser to match the selectors.

const base = LANDING_EXAMPLES['all-passed'];
const live = base.live.info!;
const simulated = base.simulated.info!;

function page(overrides: Partial<LandingPage> = {}): string {
  return renderLandingPage({ ...base, ...overrides });
}

/** A copy of the run info without some of its optional fields. */
function without(info: RunInfo, ...keys: ('cases' | 'failedTests' | 'inconclusiveQuestions')[]): RunInfo {
  const copy = { ...info };
  for (const key of keys) {
    delete copy[key];
  }
  return copy;
}

function withLive(info: RunInfo): string {
  return page({ live: { info, reportPath: 'live/' } });
}

function withSimulated(info: RunInfo): string {
  return page({ simulated: { info, reportPath: 'simulated/' } });
}

/** One block's HTML, so a check of the live block cannot be met by the simulated one. */
function section(html: string, mode: 'live' | 'simulated'): string {
  const start = html.indexOf(`<section id="${mode}"`);
  return html.slice(start, html.indexOf('</section>', start));
}

function tile(count: number, label: string, tone?: 'fail' | 'warn'): string {
  return `<li class="${tone ? `tile ${tone}` : 'tile'}"><span class="number">${count}</span> ${label}</li>`;
}

const unpublished = { createdAt: '2026-12-28T06:20:00Z', url: 'https://github.com/owner/repo/actions/runs/9' };

test('shows the project, then the live block, then the simulated block', () => {
  const html = page();

  expect(html.indexOf('<header>')).toBeLessThan(html.indexOf('id="live"'));
  expect(html.indexOf('id="live"')).toBeLessThan(html.indexOf('id="simulated"'));
  expect(html).toContain('<a href="https://github.com/owner/repo">Repository</a>');
  expect(html).toContain('<a href="https://github.com/owner/repo#readme">README</a>');
  expect(html).toMatch(/<ul class="tools"[^>]*>\s*<li>Playwright<\/li>\s*<li>TypeScript<\/li>\s*<li>Allure<\/li>\s*<li>k6<\/li>\s*<li>GitHub Actions<\/li>/);
});

test('says the weekly live run lasts while the project is maintained', () => {
  // The schedule stops after 60 days without activity in the repository (spec 011, part 4).
  const header = page().split('</header>')[0];

  expect(header).toContain('asks a real model the same questions every week while the project is maintained');
});

test('shows the date of the last live run before any other date, when no newer run left no results', () => {
  const html = page();

  expect(section(html, 'live')).toContain('<dt>Last live run</dt><dd><span class="date">2026-12-21</span> 06:20 UTC</dd>');
  const liveDate = '<span class="date">2026-12-21</span> 06:20 UTC';

  expect(html.indexOf(liveDate)).toBeGreaterThan(-1);
  expect(html.indexOf(liveDate)).toBeLessThan(html.indexOf('<span class="date">2026-12-20</span> 10:00 UTC'));
  expect(html.indexOf(liveDate)).toBeLessThan(html.indexOf('Built <span class="date">2026-12-21</span> 06:30 UTC'));
});

test('shows what each mode proves, its run, its counts and its report', () => {
  const html = page();
  const liveBlock = section(html, 'live');
  const simulatedBlock = section(html, 'simulated');

  expect(liveBlock).toContain('how one model, with our prompt and settings, behaved');
  expect(simulatedBlock).toContain('say nothing about a real model');
  expect(liveBlock).toContain('<dt>Commit</dt><dd>abc1234</dd>');
  expect(liveBlock).toContain('<dt>Workflow run</dt><dd><a href="https://github.com/owner/repo/actions/runs/7">open</a></dd>');
  expect(liveBlock).toContain('<dt>Model</dt><dd>gemini-3.5-flash-lite</dd>');
  expect(liveBlock).toContain('<dt>Runs per question</dt><dd>5</dd>');
  expect(liveBlock).toContain('<dt>Requests per minute</dt><dd>12</dd>');
  expect(liveBlock).toContain('<dt>Questions</dt><dd>44</dd>');
  for (const expected of [tile(148, 'passed'), tile(0, 'failed'), tile(0, 'inconclusive'), tile(0, 'not run')]) {
    expect(liveBlock).toContain(expected);
  }
  for (const expected of [tile(440, 'passed'), tile(0, 'failed'), tile(0, 'flaky'), tile(0, 'skipped')]) {
    expect(simulatedBlock).toContain(expected);
  }
  expect(liveBlock).toContain('<a href="live/">Open the live report</a>');
  expect(simulatedBlock).toContain('<a href="simulated/">Open the simulated report</a>');
});

test('shows each status with its word and symbol, as well as its colour', () => {
  const banner = (html: string, mode: 'live' | 'simulated') => section(html, mode).match(/<p class="banner [^"]+">.*<\/p>/)?.[0];

  expect(banner(page(), 'live')).toBe('<p class="banner pass"><span aria-hidden="true">✓</span> All passed</p>');
  expect(banner(renderLandingPage(LANDING_EXAMPLES['live-failures']), 'live')).toBe('<p class="banner fail"><span aria-hidden="true">✗</span> Failures</p>');
  expect(banner(renderLandingPage(LANDING_EXAMPLES['live-incomplete']), 'live')).toBe('<p class="banner warn"><span aria-hidden="true">!</span> Incomplete</p>');
  expect(banner(renderLandingPage(LANDING_EXAMPLES['live-incomplete']), 'simulated')).toBe(
    '<p class="banner warn"><span aria-hidden="true">!</span> Needs attention</p>',
  );
  expect(banner(renderLandingPage(LANDING_EXAMPLES['no-live-report']), 'live')).toBe('<p class="banner none"><span aria-hidden="true">–</span> No report</p>');
});

test('colours a count that needs looking at, and leaves zero neutral', () => {
  const liveBlock = section(renderLandingPage(LANDING_EXAMPLES['live-failures']), 'live');
  const simulatedBlock = section(renderLandingPage(LANDING_EXAMPLES['live-incomplete']), 'simulated');

  expect(liveBlock).toContain(tile(14, 'failed', 'fail'));
  expect(liveBlock).toContain(tile(2, 'inconclusive', 'warn'));
  expect(liveBlock).toContain(tile(0, 'not run'));
  expect(simulatedBlock).toContain(tile(1, 'flaky', 'warn'));
  expect(simulatedBlock).toContain(tile(0, 'failed'));
});

test('says so when a live run has no cases', () => {
  expect(section(withLive(without(live, 'cases')), 'live')).toContain('<p>This run has no cases.</p>');
});

test('says so instead of linking when a report is not available', () => {
  const html = page({ live: { reportPath: 'live/' } });

  expect(section(html, 'live')).toContain('No live report is available');
  expect(html).not.toContain('Open the live report');
});

test('notes a newer live run that was not published', () => {
  const html = page({ live: { info: live, reportPath: 'live/', unpublished } });

  expect(section(html, 'live')).toContain(
    '<p class="note">A newer live run, on <span class="date">2026-12-28</span> 06:20 UTC, left no results to publish: <a href="https://github.com/owner/repo/actions/runs/9">see that run</a>. The report below, from <span class="date">2026-12-21</span> 06:20 UTC, is older.</p>',
  );
  // "Last live run" keeps one meaning: with a newer run, the published one is named as such.
  expect(section(html, 'live')).toContain('<dt>Published live run</dt><dd><span class="date">2026-12-21</span> 06:20 UTC</dd>');
  expect(section(html, 'live')).not.toContain('Last live run');
});

test('does not call a report older when there is none', () => {
  const html = page({ live: { reportPath: 'live/', unpublished } });

  expect(section(html, 'live')).toContain('The latest live run, on <span class="date">2026-12-28</span> 06:20 UTC, left no results to publish');
  expect(html).not.toContain('The report below');
});

test('notes old live results only after 8 days from the most recent live run', () => {
  const note = 'The weekly run may have stopped.';
  const builtAt = (days: number, ms = 0) => new Date(Date.parse(live.finishedAt) + days * 24 * 60 * 60 * 1000 + ms).toISOString();

  expect(page({ builtAt: builtAt(8) })).not.toContain(note);
  expect(page({ builtAt: builtAt(8, 1) })).toContain(note);
  expect(renderLandingPage(LANDING_EXAMPLES['live-incomplete'])).toContain(note);
  expect(page({ live: { info: live, reportPath: 'live/', unpublished: { ...unpublished, createdAt: builtAt(2) } }, builtAt: builtAt(10) })).not.toContain(note);
});

test('names the failed and inconclusive tests, at most 10, then says how many more', () => {
  const liveBlock = section(renderLandingPage(LANDING_EXAMPLES['live-failures']), 'live');
  const shown = [...liveBlock.matchAll(/<li>(Failed|Inconclusive): /g)];

  expect(liveBlock).toContain('<h3>Tests to look at</h3>');
  expect(liveBlock).toContain('<li>Failed: repeated › gives the price of the trail mug as the shop data says</li>');
  expect(shown).toHaveLength(MAX_NAMES);
  expect(liveBlock).toContain('<p class="more">and 3 more in the report</p>');
  expect(liveBlock.indexOf('Tests to look at')).toBeLessThan(liveBlock.indexOf('Open the live report'));
});

test('lists failed names before inconclusive ones, and adds no "more" line at exactly 10', () => {
  const liveBlock = section(
    withLive({ ...live, failedTests: ['api › one'], inconclusiveQuestions: Array.from({ length: 9 }, (_, index) => `repeated › question ${index}`) }),
    'live',
  );

  expect(liveBlock.indexOf('<li>Failed: api › one</li>')).toBeLessThan(liveBlock.indexOf('<li>Inconclusive: repeated › question 0</li>'));
  expect(liveBlock).toContain('<li>Inconclusive: repeated › question 8</li>');
  expect(liveBlock).not.toContain('class="more"');
});

test('shows no names heading for a run without names, as written before spec 008', () => {
  const withoutNames = without({ ...live, cases: { ...live.cases!, failed: 2 } }, 'failedTests', 'inconclusiveQuestions');

  expect(section(withLive(withoutNames), 'live')).not.toContain('Tests to look at');
  expect(section(withLive(live), 'live')).not.toContain('Tests to look at');
});

test('shows a test name with markup in it as text', () => {
  const html = withSimulated({ ...simulated, failedTests: ['chromium › <img src=x onerror=alert(1)>'] });

  expect(html).toContain('<li>Failed: chromium › &lt;img src=x onerror=alert(1)&gt;</li>');
  expect(html).not.toContain('<img');
});

test('escapes every value from a run, and has no script', () => {
  const html = withLive({ ...live, live: { model: '<script>alert(1)</script>', runsPerQuestion: 5, requestsPerMinute: 12 } });

  expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
  expect(html).not.toContain('<script');
});

test('has a Content-Security-Policy that allows inline styles and nothing else', () => {
  expect(page()).toMatch(/<meta charset="utf-8">\s*<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; [^"]*">/);
});

test('links only to https addresses', () => {
  const html = page({ live: { info: { ...live, runUrl: 'javascript:alert(1)' }, reportPath: 'live/' }, repositoryUrl: 'javascript:alert(1)' });

  expect(html).not.toContain('href="javascript:');
});

test('never shows a number that adds the two modes together', () => {
  const html = renderLandingPage(LANDING_EXAMPLES['live-failures']);
  const liveNumbers = [...section(html, 'live').matchAll(/<span class="number">(\d+)<\/span>/g)].map(([, value]) => Number(value));
  const simulatedNumbers = [...section(html, 'simulated').matchAll(/<span class="number">(\d+)<\/span>/g)].map(([, value]) => Number(value));
  const allNumbers = [...html.matchAll(/<span class="number">(\d+)<\/span>/g)].map(([, value]) => Number(value));
  const sums = liveNumbers.flatMap((a) => simulatedNumbers.filter((b) => a > 0 && b > 0).map((b) => a + b));

  expect(allNumbers).toHaveLength(8);
  expect(allNumbers.filter((value) => sums.includes(value))).toEqual([]);
});

test('sets no colour outside the style sheet', () => {
  for (const name of EXAMPLE_NAMES) {
    expect(renderLandingPage(LANDING_EXAMPLES[name])).not.toMatch(/\sstyle=/);
  }
});

test('has a style rule for every class, and every rule matches the page', async ({ page: browser }) => {
  const classes = new Set<string>();
  const counts: [string, number][] = [];
  for (const name of EXAMPLE_NAMES) {
    await browser.setContent(renderLandingPage(LANDING_EXAMPLES[name]));
    for (const className of await browser.evaluate(() => [...document.querySelectorAll('[class]')].flatMap((element) => [...element.classList]))) {
      classes.add(className);
    }
    for (const { selector } of STYLE_RULES) {
      counts.push([selector, await browser.locator(selector).count()]);
    }
  }
  const selectors = STYLE_RULES.map(({ selector }) => selector);
  const matched = new Set(counts.filter(([, count]) => count > 0).map(([selector]) => selector));

  expect([...classes].filter((className) => !selectors.some((selector) => selector.split(/[\s.]+/).includes(className)))).toEqual([]);
  expect(selectors.filter((selector) => !matched.has(selector))).toEqual([]);
});
