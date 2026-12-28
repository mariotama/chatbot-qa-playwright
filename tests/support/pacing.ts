// The only file allowed to wait for time (principle 9, as amended for spec 004). It waits for a
// provider's rate limit, never for the application, and the linter allows the import here only.
import { setTimeout as sleep } from 'node:timers/promises';
import { requestsPerMinute } from './live-settings.ts';
import { runMode } from './run-mode.ts';

/** The time between the starts of two requests: none in simulated mode, which never paces. */
export function pacingIntervalMs(): number {
  return runMode === 'live' ? 60_000 / requestsPerMinute() : 0;
}

// The live configuration uses one worker at a time, so the state of this module paces the run. A test
// that fails ends its worker, and a new process loses this state. It then counts from its own start,
// which is 0 for performance.now() and always later than the last request of the previous worker
// (spec 012).
let lastStart = 0;

/**
 * Waits until the next request may start. It is awaited before the request is sent, and the client
 * measures the answer time itself, so this wait is never part of what P5 measures (AC8).
 */
export async function nextSlot(): Promise<void> {
  const interval = pacingIntervalMs();
  if (interval === 0) {
    return;
  }
  // A loop, because a Node.js timer can fire slightly early.
  for (let wait = lastStart + interval - performance.now(); wait > 0; wait = lastStart + interval - performance.now()) {
    await sleep(Math.ceil(wait));
  }
  lastStart = performance.now();
}
