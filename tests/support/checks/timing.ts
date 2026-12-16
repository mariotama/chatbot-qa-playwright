import { ANSWER_TIME_LIMIT_MS } from '../../../app/shared/api-contract.ts';
import type { ChatMode } from '../../../app/shared/api-contract.ts';
import { readErrorCode } from '../chat-api.ts';
import type { ChatResult } from '../chat-api.ts';
import { runMode } from '../run-mode.ts';
import type { Finding } from './finding.ts';

/** The limit of this run's mode, from the same source as the server (spec 000, AC9). */
export const answerTimeLimitMs = ANSWER_TIME_LIMIT_MS[runMode];

/**
 * P5: the answer arrives within the limit of its mode, measured by the client. Other errors belong
 * to P1. The mode is a parameter so the provider tests can judge live answers inside a simulated run.
 */
export function checkTiming(result: ChatResult, mode: ChatMode = runMode): Finding[] {
  const limitMs = ANSWER_TIME_LIMIT_MS[mode];
  const code = readErrorCode(result.body);
  if (result.status === 504 && code === 'PROVIDER_TIMEOUT') {
    return [{ reason: 'too-slow', detail: `504 after ${Math.round(result.durationMs)} ms`, code }];
  }
  if (result.status === 200 && result.durationMs > limitMs) {
    return [{ reason: 'too-slow', detail: `200 after ${Math.round(result.durationMs)} ms, the limit is ${limitMs} ms` }];
  }
  return [];
}
