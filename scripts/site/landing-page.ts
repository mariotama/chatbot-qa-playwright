// The landing page of the site (spec 006). Pure, so its content has check examples. It has no
// script, and every value from a run is escaped.
import type { RunInfo } from '../../tests/support/run-info.ts';
import { LANDING_PAGE_POLICY } from './harden-report.ts';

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
}

const MEANING = {
  live:
    'Live runs send the questions to Google Gemini. They show how one model, with our prompt and settings, behaved on our cases during this run, and nothing about questions we did not ask or other models.',
  simulated:
    'Simulated runs use a deterministic stand-in for the model, with no network. They show that the application and the checks work, and say nothing about a real model.',
};

export function escapeHtml(text: string): string {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
}

/** A link only for an https address, so a value from a run cannot become a `javascript:` link. */
function link(url: string | undefined, text: string): string {
  return url !== undefined && url.startsWith('https://') ? `<a href="${escapeHtml(url)}">${escapeHtml(text)}</a>` : escapeHtml(text);
}

function date(iso: string): string {
  return `${iso.slice(0, 10)} ${iso.slice(11, 16)} UTC`;
}

function counts(info: RunInfo): string {
  if (info.mode === 'live' && info.cases && info.live) {
    const { passed, failed, inconclusive, notRun, questions } = info.cases;
    return [
      `<p>Cases: ${passed} passed, ${failed} failed, ${inconclusive} inconclusive, ${notRun} not run, in ${questions} questions.</p>`,
      `<p>Model: ${escapeHtml(info.live.model)}. Runs per question: ${info.live.runsPerQuestion}. Requests per minute: ${info.live.requestsPerMinute}.</p>`,
    ].join('\n');
  }
  const { passed, failed, flaky, skipped } = info.tests;
  return `<p>Tests: ${passed} passed, ${failed} failed, ${flaky} flaky, ${skipped} skipped.</p>`;
}

function block(mode: 'live' | 'simulated', { info, reportPath, unpublished }: ModeBlock): string {
  const title = mode === 'live' ? 'Live results' : 'Simulated results';
  const lines = [`<section id="${mode}">`, `<h2>${title}</h2>`];
  if (info === undefined) {
    lines.push(`<p>No ${mode} report is available: no run has published one, or its results have expired.</p>`);
  } else {
    lines.push(
      `<p class="date">${mode === 'live' ? 'Last live run' : 'Run'}: ${escapeHtml(date(info.finishedAt))}</p>`,
      `<p>${MEANING[mode]}</p>`,
      `<p>Commit: ${escapeHtml(info.commit ?? 'not recorded')}. Workflow run: ${link(info.runUrl, info.runUrl ? 'open' : 'not recorded')}.</p>`,
      counts(info),
      `<p><a href="${escapeHtml(reportPath)}">Open the ${mode} report</a></p>`,
    );
  }
  if (unpublished !== undefined) {
    const when = escapeHtml(date(unpublished.createdAt));
    const run = link(unpublished.url, 'see that run');
    lines.push(
      info === undefined
        ? `<p class="note">The latest live run, on ${when}, left no results to publish: ${run}.</p>`
        : `<p class="note">A newer live run, on ${when}, left no results to publish: ${run}. The report above is older.</p>`,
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
<title>Larkfield chatbot test results</title>
<style>
body { font-family: system-ui, sans-serif; max-width: 46rem; margin: 2rem auto; padding: 0 1rem; line-height: 1.5; color: #1f2328; }
section { border: 1px solid #d0d7de; border-radius: 6px; padding: 0 1rem; margin: 1.5rem 0; }
.date { font-weight: 600; }
.note { background: #fff8c5; padding: 0.5rem; }
</style>
</head>
<body>
<h1>Larkfield chatbot test results</h1>
<p>Test results for a customer support chatbot of a fictional shop. Simulated and live results are kept apart, and never added together.</p>
${block('live', page.live)}
${block('simulated', page.simulated)}
<p>Built ${escapeHtml(date(page.builtAt))}.</p>
</body>
</html>
`;
}
