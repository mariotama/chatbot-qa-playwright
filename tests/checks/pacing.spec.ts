import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { expect, test } from '@playwright/test';
import type { ChatMode } from '../../app/shared/api-contract.ts';

// The pacing of a new worker process (spec 012). Each test runs the probe in a new process, because
// the start of the process is what the first wait counts from. No server and no request is needed.

const PROBE = fileURLToPath(new URL('../support/pacing-probe.ts', import.meta.url));

/** When the first two slots of a new process open, in milliseconds from its start. */
async function openSlots(mode: ChatMode, requestsPerMinute: number): Promise<[first: number, second: number]> {
  const { stdout } = await promisify(execFile)(process.execPath, [PROBE], {
    env: { ...process.env, CHAT_RUN_MODE: mode, LIVE_REQUESTS_PER_MINUTE: String(requestsPerMinute) },
  });
  return JSON.parse(stdout) as [number, number];
}

test('makes a new worker wait one interval before its first live request, and between requests', async () => {
  const [first, second] = await openSlots('live', 60);

  expect(first).toBeGreaterThanOrEqual(1_000);
  // The probe reads the clock just after a slot opens, so the gap it sees can be a hair short.
  expect(second - first).toBeGreaterThanOrEqual(999);
});

test('never waits in simulated mode', async () => {
  const [, second] = await openSlots('simulated', 6);

  // One interval at this rate, which is what a single wait would take.
  expect(second).toBeLessThan(10_000);
});
