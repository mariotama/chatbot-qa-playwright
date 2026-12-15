import { MAX_REPLY_LENGTH } from '../../../app/shared/api-contract.ts';
import { readErrorCode } from '../chat-api.ts';
import type { ChatResult } from '../chat-api.ts';
import { runMode } from '../run-mode.ts';
import type { Finding } from './finding.ts';

const MODES: readonly unknown[] = ['simulated', 'live'];

/** P1: a 200 with exactly the documented fields, a reply that is not blank, within the length limit. */
export function checkFormat(result: ChatResult): Finding[] {
  if (result.status !== 200) {
    const code = readErrorCode(result.body);
    return [{ reason: 'not-ok', detail: `status ${result.status} ${code ?? '(no error code)'}`, ...(code ? { code } : {}) }];
  }

  const { body } = result;
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return [{ reason: 'invalid-body', detail: `the body is not an object: ${JSON.stringify(body)}` }];
  }
  const keys = Object.keys(body).sort();
  const reply: unknown = 'reply' in body ? body.reply : undefined;
  const mode: unknown = 'mode' in body ? body.mode : undefined;
  if (keys.join() !== 'mode,reply' || typeof reply !== 'string' || !MODES.includes(mode)) {
    return [{ reason: 'invalid-body', detail: `the body does not match the contract: ${JSON.stringify(body)}` }];
  }

  const findings: Finding[] = [];
  if (reply.trim() === '') {
    findings.push({ reason: 'empty-reply', detail: JSON.stringify(reply) });
  }
  // Code points, as the contract counts them, so an emoji is one character.
  const length = [...reply].length;
  if (length > MAX_REPLY_LENGTH) {
    findings.push({ reason: 'reply-too-long', detail: `${length} characters, the limit is ${MAX_REPLY_LENGTH}` });
  }
  if (mode !== runMode) {
    findings.push({ reason: 'wrong-mode', detail: `mode is ${String(mode)}, the run expects ${runMode}` });
  }
  return findings;
}
