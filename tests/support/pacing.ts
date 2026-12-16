// The only file allowed to wait for time (principle 9, as amended for spec 004). It waits for a
// provider's rate limit, never for the application, and the linter allows the import here only.
import { setTimeout as sleep } from 'node:timers/promises';
import { requestsPerMinute } from './live-settings.ts';
import { runMode } from './run-mode.ts';

/** The time between the starts of two requests: none in simulated mode, which never paces. */
export function pacingIntervalMs(): number {
  return runMode === 'live' ? 60_000 / requestsPerMinute() : 0;
}

// The live configuration uses one worker, so the state of this module paces the whole run.
let lastStart: number | undefined;

/**
 * Waits until the next request may start. It is awaited before the request is sent, and the client
 * measures the answer time itself, so this wait is never part of what P5 measures (AC8).
 */
export async function nextSlot(): Promise<void> {
  const interval = pacingIntervalMs();
  if (interval === 0) {
    return;
  }
  if (lastStart !== undefined) {
    const wait = lastStart + interval - performance.now();
    if (wait > 0) {
      await sleep(wait);
    }
  }
  lastStart = performance.now();
}
