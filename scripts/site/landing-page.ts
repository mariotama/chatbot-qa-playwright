// The landing page of the site (specs 006 and 008). Pure, so its content has check examples. It has
// no script, every value from a run is escaped, and its colours come only from landing-colours.ts.
import type { RunInfo } from '../../tests/support/run-info.ts';
import { LANDING_PAGE_POLICY } from './harden-report.ts';
import { styleSheet } from './landing-colours.ts';
import { blockStatus, hasOldLiveResults } from './landing-status.ts';
import type { BlockStatus } from './landing-status.ts';

export interface UnpublishedRun {
  createdAt: string;
  url: string;
}

export interface ModeBlock {
  /** The published run's info, or nothing when no report is available. */
  info?: RunInfo;
  /** The report's path from the landing page, such as `live/`. */
  reportPath: string;
  unpublished?: UnpublishedRun;
}

export interface LandingPage {
  live: ModeBlock;
  simulated: ModeBlock;
  builtAt: string;
  /** The repository's https address, for the project block. */
  repositoryUrl: string;
}

type Mode = 'live' | 'simulated';

/** At most this many names show in a block; the report lists them all. */
export const MAX_NAMES = 10;

const MEANING: Record<Mode, string> = {
  live: 'Live runs send the questions to Google Gemini. They show how one model, with our prompt and settings, behaved on our cases during this run, and nothing about questions we did not ask or other models.',
  simulated:
    'Simulated runs use a deterministic stand-in for the model, with no network. They show that the application and the checks work, and say nothing about a real model.',
};

const TOOLS = ['Playwright', 'TypeScript', 'Allure', 'k6', 'GitHub Actions'];

/** The word, the symbol and the colour class of each status. Colour is never the only signal. */
const BANNERS: Record<BlockStatus, { word: string; symbol: string; tone: 'pass' | 'fail' | 'warn' | 'none' }> = {
  'all-passed': { word: 'All passed', symbol: '✓', tone: 'pass' },
  failures: { word: 'Failures', symbol: '✗', tone: 'fail' },
  incomplete: { word: 'Incomplete', symbol: '!', tone: 'warn' },
  'needs-attention': { word: 'Needs attention', symbol: '!', tone: 'warn' },
  'no-report': { word: 'No report', symbol: '–', tone: 'none' },
};

export function escapeHtml(text: string): string {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
}

/** A link only for an https address, so a value from a run cannot become a `javascript:` link. */
function link(url: string | undefined, text: string): string {
  return url !== undefined && url.startsWith('https://') ? `<a href="${escapeHtml(url)}">${escapeHtml(text)}</a>` : escapeHtml(text);
}

/**
 * A date as escaped HTML. The day is kept on one line, so a narrow screen does not break it at a
 * hyphen, while the line can still break before the time.
 */
function date(iso: string): string {
  return `<span class="date">${escapeHtml(iso.slice(0, 10))}</span> ${escapeHtml(iso.slice(11, 16))} UTC`;
}

interface Tile {
  count: number;
  label: string;
  /** The colour a count that is not zero takes. Zero always stays neutral. */
  tone?: 'fail' | 'warn';
}

function tiles(mode: Mode, info: RunInfo): string {
  let list: Tile[];
  if (mode === 'live') {
    if (info.cases === undefined) {
      return '<p>This run has no cases.</p>';
    }
    const { passed, failed, inconclusive, notRun } = info.cases;
    list = [
      { count: passed, label: 'passed' },
      { count: failed, label: 'failed', tone: 'fail' },
      { count: inconclusive, label: 'inconclusive', tone: 'warn' },
      { count: notRun, label: 'not run', tone: 'warn' },
    ];
  } else {
    const { passed, failed, flaky, skipped } = info.tests;
    list = [
      { count: passed, label: 'passed' },
      { count: failed, label: 'failed', tone: 'fail' },
      { count: flaky, label: 'flaky', tone: 'warn' },
      { count: skipped, label: 'skipped' },
    ];
  }
  const items = list.map(({ count, label, tone }) => {
    const className = tone !== undefined && count > 0 ? `tile ${tone}` : 'tile';
    return `<li class="${className}"><span class="number">${count}</span> ${label}</li>`;
  });
  const what = mode === 'live' ? 'Cases' : 'Tests';
  return `<ul class="tiles" aria-label="${what}">\n${items.join('\n')}\n</ul>`;
}

function names(info: RunInfo): string[] {
  if (info.failedTests === undefined && info.inconclusiveQuestions === undefined) {
    // A run from before spec 008 has no names: counts only, with no heading and no empty list.
    return [];
  }
  const all = [
    ...(info.failedTests ?? []).map((name) => `<li>Failed: ${escapeHtml(name)}</li>`),
    ...(info.inconclusiveQuestions ?? []).map((name) => `<li>Inconclusive: ${escapeHtml(name)}</li>`),
  ];
  if (all.length === 0) {
    return [];
  }
  const left = all.length - MAX_NAMES;
  return [
    '<h3>Tests to look at</h3>',
    `<ul class="names">\n${all.slice(0, MAX_NAMES).join('\n')}\n</ul>`,
    ...(left > 0 ? [`<p class="more">and ${left} more in the report</p>`] : []),
  ];
}

function details(mode: Mode, info: RunInfo, hasNewerRun: boolean): string {
  // With a newer run that left no results, the published one is not the last live run.
  const runLabel = mode === 'simulated' ? 'Run' : hasNewerRun ? 'Published live run' : 'Last live run';
  const rows: [string, string][] = [
    [runLabel, date(info.finishedAt)],
    ['Commit', escapeHtml(info.commit ?? 'not recorded')],
    ['Workflow run', link(info.runUrl, info.runUrl ? 'open' : 'not recorded')],
    ...(info.live
      ? ([
          ['Model', escapeHtml(info.live.model)],
          ['Runs per question', String(info.live.runsPerQuestion)],
          ['Requests per minute', String(info.live.requestsPerMinute)],
        ] satisfies [string, string][])
      : []),
    ...(mode === 'live' && info.cases ? ([['Questions', String(info.cases.questions)]] satisfies [string, string][]) : []),
  ];
  return `<dl class="details">\n${rows.map(([term, value]) => `<dt>${term}</dt><dd>${value}</dd>`).join('\n')}\n</dl>`;
}

function notes(mode: Mode, block: ModeBlock, builtAt: string): string[] {
  const { info, unpublished } = block;
  const lines: string[] = [];
  if (unpublished !== undefined) {
    const when = date(unpublished.createdAt);
    const run = link(unpublished.url, 'see that run');
    lines.push(
      info === undefined
        ? `<p class="note">The latest live run, on ${when}, left no results to publish: ${run}.</p>`
        : `<p class="note">A newer live run, on ${when}, left no results to publish: ${run}. The report below, from ${date(info.finishedAt)}, is older.</p>`,
    );
  }
  if (mode === 'live' && hasOldLiveResults(block, builtAt)) {
    lines.push('<p class="note">The last live run is more than 8 days older than this page. The weekly run may have stopped.</p>');
  }
  return lines;
}

function block(mode: Mode, modeBlock: ModeBlock, builtAt: string): string {
  const { info, reportPath } = modeBlock;
  const title = mode === 'live' ? 'Live results' : 'Simulated results';
  const banner = BANNERS[blockStatus(mode, info)];
  const lines = [
    `<section id="${mode}" class="block" aria-labelledby="${mode}-title">`,
    `<h2 id="${mode}-title">${title}</h2>`,
    `<p class="banner ${banner.tone}"><span aria-hidden="true">${banner.symbol}</span> ${banner.word}</p>`,
  ];
  if (info === undefined) {
    lines.push(`<p>No ${mode} report is available: no run has published one, or its results have expired.</p>`, ...notes(mode, modeBlock, builtAt));
  } else {
    lines.push(
      tiles(mode, info),
      ...notes(mode, modeBlock, builtAt),
      ...names(info),
      `<p class="report"><a href="${escapeHtml(reportPath)}">Open the ${mode} report</a></p>`,
      details(mode, info, modeBlock.unpublished !== undefined),
      `<p>${MEANING[mode]}</p>`,
    );
  }
  lines.push('</section>');
  return lines.join('\n');
}

export function renderLandingPage(page: LandingPage): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${LANDING_PAGE_POLICY}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>Larkfield chatbot test results</title>
<style>
${styleSheet()}
</style>
</head>
<body>
<header>
<h1>Larkfield chatbot test results</h1>
<p>A test framework for the customer support chatbot of a fictional online shop. It checks the chatbot's API and its page, asks a real model the same questions every week while the project is maintained, and runs a load test. Simulated and live results are kept apart, and never added together.</p>
<ul class="tools" aria-label="Main tools">
${TOOLS.map((tool) => `<li>${tool}</li>`).join('\n')}
</ul>
<p>${link(page.repositoryUrl, 'Repository')} · ${link(`${page.repositoryUrl}#readme`, 'README')}</p>
</header>
<main>
${block('live', page.live, page.builtAt)}
${block('simulated', page.simulated, page.builtAt)}
</main>
<footer>
<p>Built ${date(page.builtAt)}.</p>
</footer>
</body>
</html>
`;
}
