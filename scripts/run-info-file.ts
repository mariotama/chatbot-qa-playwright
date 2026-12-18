import { existsSync, readFileSync } from 'node:fs';
// Type-only, so this file does not load the test modules, which read the run mode when they load.
import type { CaseCounts, LiveSettings, RunInfo, TestCounts } from '../tests/support/run-info.ts';

function record(value: unknown): Map<string, unknown> | undefined {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? new Map(Object.entries(value)) : undefined;
}

function counts<K extends string>(value: unknown, keys: readonly K[]): Record<K, number> | undefined {
  const fields = record(value);
  if (fields === undefined) {
    return undefined;
  }
  const result: Partial<Record<K, number>> = {};
  for (const key of keys) {
    const count = fields.get(key);
    if (typeof count !== 'number' || !Number.isInteger(count) || count < 0) {
      return undefined;
    }
    result[key] = count;
  }
  return result as Record<K, number>;
}

function optionalString(fields: Map<string, unknown>, key: string): string | undefined | null {
  const value = fields.get(key);
  if (value === undefined) {
    return undefined;
  }
  return typeof value === 'string' ? value : null;
}

/** A list of text, nothing when the field is absent (files from before spec 008), or null when invalid. */
function optionalNames(fields: Map<string, unknown>, key: string): string[] | undefined | null {
  if (!fields.has(key)) {
    return undefined;
  }
  const value = fields.get(key);
  return Array.isArray(value) && value.every((name): name is string => typeof name === 'string') ? [...value] : null;
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0;
}

const STATUSES: readonly RunInfo['status'][] = ['passed', 'failed', 'timedout', 'interrupted'];
const TEST_KEYS: readonly (keyof TestCounts)[] = ['passed', 'failed', 'flaky', 'skipped'];
const CASE_KEYS: readonly (keyof CaseCounts)[] = ['passed', 'failed', 'inconclusive', 'notRun', 'questions'];

/** A parsed run-info.json, checked field by field, or a description of what is wrong with it. */
export function parseRunInfo(value: unknown): RunInfo | string {
  const fields = record(value);
  if (fields === undefined) {
    return 'it is not an object';
  }
  const mode = fields.get('mode');
  if (mode !== 'simulated' && mode !== 'live') {
    return 'its mode is not simulated or live';
  }
  const finishedAt = fields.get('finishedAt');
  if (typeof finishedAt !== 'string' || Number.isNaN(Date.parse(finishedAt))) {
    return 'its finishedAt is not a date';
  }
  const status = STATUSES.find((candidate) => candidate === fields.get('status'));
  if (status === undefined) {
    return 'its status is not a Playwright run status';
  }
  const tests = counts(fields.get('tests'), TEST_KEYS);
  if (tests === undefined) {
    return 'its test counts are missing or invalid';
  }
  const commit = optionalString(fields, 'commit');
  const runUrl = optionalString(fields, 'runUrl');
  if (commit === null || runUrl === null) {
    return 'its commit or run link is not text';
  }
  const cases = fields.has('cases') ? counts(fields.get('cases'), CASE_KEYS) : undefined;
  if (fields.has('cases') && cases === undefined) {
    return 'its case counts are invalid';
  }
  let live: LiveSettings | undefined;
  if (mode === 'live') {
    const settings = record(fields.get('live'));
    const model = settings?.get('model');
    const runsPerQuestion = settings?.get('runsPerQuestion');
    const requestsPerMinute = settings?.get('requestsPerMinute');
    if (typeof model !== 'string' || !isPositiveInteger(runsPerQuestion) || !isPositiveInteger(requestsPerMinute)) {
      return 'it is a live run without its model and settings';
    }
    live = { model, runsPerQuestion, requestsPerMinute };
  }
  const failedTests = optionalNames(fields, 'failedTests');
  if (failedTests === null) {
    return 'its failed test names are not a list of text';
  }
  const inconclusiveQuestions = optionalNames(fields, 'inconclusiveQuestions');
  if (inconclusiveQuestions === null) {
    return 'its inconclusive question names are not a list of text';
  }
  return {
    mode,
    finishedAt,
    ...(commit === undefined ? {} : { commit }),
    ...(runUrl === undefined ? {} : { runUrl }),
    status,
    tests,
    ...(cases === undefined ? {} : { cases }),
    ...(live === undefined ? {} : { live }),
    ...(failedTests === undefined ? {} : { failedTests }),
    ...(inconclusiveQuestions === undefined ? {} : { inconclusiveQuestions }),
  };
}

/**
 * Reads run-info.json and stops with a clear error when it is missing or invalid. There is no
 * default and no other file to fall back to, so a report never carries another run's mode (plan 006).
 */
export function readRunInfo(path: string): RunInfo {
  if (!existsSync(path)) {
    throw new Error(`${path} does not exist. Run the tests first: the run writes it when it ends. No report is built without it.`);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    throw new Error(`${path} is not valid JSON. No report is built without it.`);
  }
  const info = parseRunInfo(parsed);
  if (typeof info === 'string') {
    throw new Error(`${path} cannot be used: ${info}. No report is built without it.`);
  }
  return info;
}
