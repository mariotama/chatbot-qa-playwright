// The run settings that the live configuration reads before it sets the mode. This file must not
// import run-mode.ts: it reads CHAT_RUN_MODE when it loads, which would be too early.

const DEFAULT_RUNS = 5;
const MAX_RUNS = 5;
const DEFAULT_REQUESTS_PER_MINUTE = 12;

/**
 * Runs per question, from LIVE_RUNS, in both modes (plan 004). More than 5 would not fit the daily
 * quota or the job limit of a live run, so any value outside 1 to 5 stops the run.
 */
export function runsPerQuestion(): number {
  const value = process.env['LIVE_RUNS'];
  if (value === undefined || value === '') {
    return DEFAULT_RUNS;
  }
  const runs = Number(value);
  if (!Number.isInteger(runs) || runs < 1 || runs > MAX_RUNS) {
    throw new Error(`LIVE_RUNS must be a whole number from 1 to ${MAX_RUNS}, not "${value}"`);
  }
  return runs;
}

/** The request rate of a live run, from LIVE_REQUESTS_PER_MINUTE. 15 is the free-tier limit, so 12 leaves a margin. */
export function requestsPerMinute(): number {
  const value = process.env['LIVE_REQUESTS_PER_MINUTE'];
  if (value === undefined || value === '') {
    return DEFAULT_REQUESTS_PER_MINUTE;
  }
  const rate = Number(value);
  if (!Number.isFinite(rate) || rate <= 0) {
    throw new Error(`LIVE_REQUESTS_PER_MINUTE must be a number above 0, not "${value}"`);
  }
  return rate;
}
