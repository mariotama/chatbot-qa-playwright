// Builds the site: the latest eligible run of each mode, its Allure report, and the landing page
// (spec 006). Usage: node scripts/site/build-site.ts <output folder>, with GH_TOKEN for `gh`.
// It reads only through the API: which results are published never depends on the event that
// started the publication.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readRunInfo } from '../run-info-file.ts';
import { checkFolder, hardenReport } from './harden-report.ts';
import { renderLandingPage } from './landing-page.ts';
import type { ModeBlock } from './landing-page.ts';
import { isEligible, selectRun } from './select-runs.ts';
import type { SiteMode, WorkflowRun } from './select-runs.ts';

const WORKFLOWS: Record<SiteMode, string> = { simulated: 'pull-request.yml', live: 'live.yml' };
const ARTIFACT = 'allure-results';

function gh(args: readonly string[]): string {
  return execFileSync('gh', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
}

function field(value: unknown, name: string): unknown {
  return typeof value === 'object' && value !== null ? new Map(Object.entries(value)).get(name) : undefined;
}

function text(value: unknown, name: string): string {
  const found = field(value, name);
  if (typeof found !== 'string') {
    throw new Error(`The GitHub API returned a run without ${name}.`);
  }
  return found;
}

function repositoryName(): string {
  return process.env['GITHUB_REPOSITORY'] ?? gh(['repo', 'view', '--json', 'nameWithOwner', '--jq', '.nameWithOwner']).trim();
}

/** The completed runs of a workflow on main, newest first, as the API lists them. */
function listRuns(repository: string, mode: SiteMode): Omit<WorkflowRun, 'hasResults'>[] {
  const body: unknown = JSON.parse(
    gh(['api', `repos/${repository}/actions/workflows/${WORKFLOWS[mode]}/runs?branch=main&status=completed&per_page=50`]),
  );
  const runs = field(body, 'workflow_runs');
  if (!Array.isArray(runs)) {
    throw new Error(`The GitHub API returned no list of runs for ${WORKFLOWS[mode]}.`);
  }
  return runs.map((run: unknown) => {
    const id = field(run, 'id');
    if (typeof id !== 'number') {
      throw new Error('The GitHub API returned a run without an id.');
    }
    return {
      id,
      event: text(run, 'event'),
      headBranch: text(run, 'head_branch'),
      headRepository: text(field(run, 'head_repository'), 'full_name'),
      createdAt: text(run, 'created_at'),
      url: text(run, 'html_url'),
    };
  });
}

function hasResults(repository: string, runId: number): boolean {
  const body: unknown = JSON.parse(gh(['api', `repos/${repository}/actions/runs/${runId}/artifacts?name=${ARTIFACT}`]));
  const artifacts = field(body, 'artifacts');
  return Array.isArray(artifacts) && artifacts.some((artifact: unknown) => field(artifact, 'expired') === false);
}

/**
 * The runs of a mode, with whether each has results. Eligible runs are checked newest first, up to
 * the first with results: older ones cannot change the choice, so they are not asked about.
 */
function runsWithResults(repository: string, mode: SiteMode): WorkflowRun[] {
  const runs = listRuns(repository, mode).sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  let found = false;
  return runs.map((run) => {
    const withResults = !found && isEligible({ ...run, hasResults: false }, mode, repository) && hasResults(repository, run.id);
    found ||= withResults;
    return { ...run, hasResults: withResults };
  });
}

function buildReport(repository: string, mode: SiteMode, run: WorkflowRun, work: string, output: string): ModeBlock {
  const folder = join(work, mode);
  gh(['run', 'download', String(run.id), '--repo', repository, '--name', ARTIFACT, '--dir', folder]);
  const runInfoPath = join(folder, 'test-results', 'run-info.json');
  const info = readRunInfo(runInfoPath);
  if (info.mode !== mode) {
    throw new Error(`Run ${run.id} of ${WORKFLOWS[mode]} holds ${info.mode} results, not ${mode}. Nothing is published.`);
  }
  // allurerc.ts reads RUN_INFO, so the report's title and environment come from this run only.
  execFileSync(
    process.execPath,
    [join('node_modules', 'allure', 'cli.js'), 'generate', join(folder, 'allure-results'), '--clean', '--output', join(output, mode)],
    { stdio: 'inherit', env: { ...process.env, RUN_INFO: runInfoPath } },
  );
  hardenReport(join(output, mode));
  return { info, reportPath: `${mode}/` };
}

function main(): void {
  const output = process.argv[2];
  if (output === undefined) {
    throw new Error('Usage: node scripts/site/build-site.ts <output folder>');
  }
  const repository = repositoryName();
  rmSync(output, { recursive: true, force: true });
  mkdirSync(output, { recursive: true });
  const work = mkdtempSync(join(tmpdir(), 'site-results-'));

  const siteBlock = (mode: SiteMode): ModeBlock => {
    const { published, unpublished } = selectRun(runsWithResults(repository, mode), mode, repository);
    const block: ModeBlock = published ? buildReport(repository, mode, published, work, output) : { reportPath: `${mode}/` };
    console.log(`${mode}: ${published ? `run ${published.id}` : 'no report'}${unpublished ? `, newer run ${unpublished.id} not published` : ''}`);
    return unpublished ? { ...block, unpublished: { createdAt: unpublished.createdAt, url: unpublished.url } } : block;
  };
  try {
    const live = siteBlock('live');
    const simulated = siteBlock('simulated');
    const repositoryUrl = `${process.env['GITHUB_SERVER_URL'] ?? 'https://github.com'}/${repository}`;
    writeFileSync(join(output, 'index.html'), renderLandingPage({ live, simulated, builtAt: new Date().toISOString(), repositoryUrl }));
    // A finding throws, so the workflow deploys nothing and the previous site stays.
    checkFolder(output);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

main();
