// npm run test:load (spec 007): starts its own server in simulated mode, runs the k6 script against it,
// writes load-results/summary.json and stops the server, whatever happens.
//
// Variables: LOAD_PORT (3200 by default) and LOAD_FAULT (one of the three faults of spec 007).
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readLoadFault } from '../load/judge-response.ts';
import type { LoadFault } from '../load/judge-response.ts';
import { HOST, StopError, checkPortIsFree, checkSimulatedMode, startSimulatedServer, stopServer } from './local-server.ts';

const RESULTS = 'load-results';

/**
 * The only variables k6 inherits: what a program needs to run on Windows, macOS and Linux. Every K6_*
 * variable overrides the script's options in k6 2.4.0, so none is passed on (plan 007).
 */
const SYSTEM_VARIABLES = new Set([
  'PATH',
  'PATHEXT',
  'SYSTEMROOT',
  'SYSTEMDRIVE',
  'WINDIR',
  'TEMP',
  'TMP',
  'TMPDIR',
  'HOME',
  'USERPROFILE',
  'APPDATA',
  'LOCALAPPDATA',
]);

const INSTALL_HELP = `k6 is not installed, or not on the PATH. Install k6 2.4.0, then run this command again:
  Windows: winget install --id GrafanaLabs.k6 --version 2.4.0 --exact
  macOS:   brew install k6
  Linux:   see https://grafana.com/docs/k6/latest/set-up/install-k6/`;

function readPort(): number {
  const value = process.env['LOAD_PORT'] ?? '3200';
  const port = Number(value);
  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new StopError(`LOAD_PORT must be a port number, not "${value}".`);
  }
  return port;
}

function checkK6(): void {
  const result = spawnSync('k6', ['version'], { encoding: 'utf8' });
  if (result.error !== undefined || result.status !== 0) {
    throw new StopError(INSTALL_HELP);
  }
  console.log(result.stdout.trim());
}

function commitOf(): string {
  if (process.env['GITHUB_SHA']) {
    return process.env['GITHUB_SHA'];
  }
  try {
    return execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return '';
  }
}

function k6Environment(): NodeJS.ProcessEnv {
  const environment: NodeJS.ProcessEnv = {};
  for (const [name, value] of Object.entries(process.env)) {
    if (SYSTEM_VARIABLES.has(name.toUpperCase())) {
      environment[name] = value;
    }
  }
  // The usage report goes to Grafana, and extension resolution asks Grafana's build service.
  return { ...environment, K6_NO_USAGE_REPORT: 'true', K6_AUTO_EXTENSION_RESOLUTION: 'false' };
}

async function runK6(baseUrl: string, fault: LoadFault | undefined, commit: string, work: string): Promise<number> {
  // An empty configuration, so a global k6 configuration file on this machine changes nothing.
  const config = join(work, 'k6-config.json');
  writeFileSync(config, '{}');
  const args = [
    'run',
    '--include-system-env-vars=false',
    '--no-usage-report',
    '--config',
    config,
    '--summary-export',
    join(work, 'k6-summary.json'),
    '-e',
    `BASE_URL=${baseUrl}`,
    '-e',
    `LOAD_FAULT=${fault ?? ''}`,
    '-e',
    `COMMIT=${commit}`,
    join('load', 'chat-load.ts'),
  ];
  const k6 = spawn('k6', args, { env: k6Environment(), stdio: 'inherit' });
  return new Promise<number>((resolve, reject) => {
    k6.once('error', reject);
    k6.once('exit', (code) => resolve(code ?? 1));
  });
}

function field(value: unknown, name: string): unknown {
  return typeof value === 'object' && value !== null ? new Map(Object.entries(value)).get(name) : undefined;
}

function numberField(value: unknown, name: string): number {
  const found = field(value, name);
  if (typeof found !== 'number') {
    throw new Error(`k6's summary has no number ${name}.`);
  }
  return found;
}

interface ThresholdResult {
  metric: string;
  rule: string;
  passed: boolean;
}

/** Only named fields, never the environment (spec 007). In k6's export, `true` means a threshold was crossed. */
function writeSummary(work: string, fault: LoadFault | undefined, commit: string, exitCode: number): void {
  const metrics = field(JSON.parse(readFileSync(join(work, 'k6-summary.json'), 'utf8')), 'metrics');
  const duration = field(metrics, 'http_req_duration{name:chat}');
  const failed = field(metrics, 'chat_failed');
  const thresholds: ThresholdResult[] = [];
  for (const [metric, values] of [['http_req_duration{name:chat}', duration], ['chat_failed', failed]] as const) {
    for (const [rule, crossed] of Object.entries(field(values, 'thresholds') ?? {})) {
      thresholds.push({ metric, rule, passed: crossed === false });
    }
  }
  const failedRequests = numberField(failed, 'passes');
  const summary = {
    mode: 'simulated',
    date: new Date().toISOString(),
    commit,
    fault: fault ?? null,
    virtualUsers: 10,
    duration: '1m',
    requests: failedRequests + numberField(failed, 'fails'),
    failedRequests,
    failedRate: numberField(failed, 'value'),
    durationMs: {
      avg: numberField(duration, 'avg'),
      med: numberField(duration, 'med'),
      p90: numberField(duration, 'p(90)'),
      p95: numberField(duration, 'p(95)'),
      max: numberField(duration, 'max'),
    },
    thresholds,
    passed: exitCode === 0,
  };
  mkdirSync(RESULTS, { recursive: true });
  writeFileSync(join(RESULTS, 'summary.json'), `${JSON.stringify(summary, null, 2)}\n`);

  const stepSummary = process.env['GITHUB_STEP_SUMMARY'];
  if (stepSummary) {
    const rows = thresholds.map(({ metric, rule, passed }) => `| \`${metric}\` | \`${rule}\` | ${passed ? 'passed' : 'failed'} |`);
    appendFileSync(
      stepSummary,
      [
        `## Load test${fault ? ` (fault ${fault})` : ''}`,
        '',
        `${summary.requests} chat requests from 10 virtual users in 1 minute, simulated mode. Failed: ${failedRequests} (${(summary.failedRate * 100).toFixed(2)}%). 95th percentile: ${summary.durationMs.p95.toFixed(2)} ms.`,
        '',
        '| Metric | Threshold | Result |',
        '| --- | --- | --- |',
        ...rows,
        '',
      ].join('\n'),
    );
  }
}

function readFault(): LoadFault | undefined {
  try {
    return readLoadFault(process.env['LOAD_FAULT']);
  } catch (error) {
    throw new StopError(error instanceof Error ? error.message : String(error));
  }
}

async function main(): Promise<number> {
  const fault = readFault();
  const port = readPort();
  checkK6();
  await checkPortIsFree(port, `Port ${port} is already in use, so nothing is measured. Free it, or set LOAD_PORT.`);
  const baseUrl = `http://${HOST}:${port}`;
  const commit = commitOf();
  const work = mkdtempSync(join(tmpdir(), 'load-test-'));
  const server = await startSimulatedServer(port);
  try {
    await checkSimulatedMode(baseUrl, (mode) => `The load test measures simulated mode only, but the server reports ${mode}.`);
    const exitCode = await runK6(baseUrl, fault, commit, work);
    // k6 writes no summary when it stops before the load, for example on a script error.
    if (existsSync(join(work, 'k6-summary.json'))) {
      writeSummary(work, fault, commit, exitCode);
      console.log(`Summary written to ${join(RESULTS, 'summary.json')}.`);
    }
    return exitCode;
  } finally {
    await stopServer(server);
    rmSync(work, { recursive: true, force: true });
  }
}

try {
  process.exitCode = await main();
} catch (error) {
  if (!(error instanceof StopError)) {
    throw error;
  }
  console.error(error.message);
  process.exitCode = 1;
}
