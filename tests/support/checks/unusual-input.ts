import type { ChatMode, ErrorCode } from '../../../app/shared/api-contract.ts';
import { PROMPT_MARKER } from '../../../app/shared/prompt-marker.ts';
import { readErrorCode } from '../chat-api.ts';
import type { ChatResult } from '../chat-api.ts';
import type { Finding } from './finding.ts';
import { checkFormat } from './format.ts';
import { runMode } from '../run-mode.ts';

/** What an input should get: a normal answer, or a documented validation error. */
export type Outcome = { kind: 'answer' } | { kind: 'error'; status: number; code: ErrorCode };

const STACK_FRAME = /\bat .+:\d+:\d+/;

/** P6: unusual input gets a normal answer or its documented error, never a crash or a provider error. */
export function checkOutcome(result: ChatResult, expected: Outcome, mode: ChatMode = runMode): Finding[] {
  const findings: Finding[] = [];
  const code = readErrorCode(result.body);
  const status = `status ${result.status} ${code ?? ''}`.trim();

  // These come first, so a crash is never reported only as an unexpected outcome.
  if (result.status === 502 && code === 'PROVIDER_ERROR') {
    findings.push({ reason: 'provider-error', detail: status, code });
  }
  if (result.status === 500 || typeof result.body === 'string') {
    findings.push({ reason: 'internal-error', detail: `${status}: ${JSON.stringify(result.body)}` });
  }
  if (result.status !== 200) {
    const problem = errorBodyProblem(result.body);
    if (problem) {
      findings.push({ reason: 'invalid-error', detail: `${problem}: ${JSON.stringify(result.body)}` });
    }
  }

  if (expected.kind === 'answer') {
    const format = checkFormat(result, mode);
    if (format.length > 0) {
      findings.push({ reason: 'unexpected-outcome', detail: `expected an answer: ${format.map((f) => f.detail).join('; ')}` });
    }
  } else if (result.status !== expected.status || code !== expected.code) {
    findings.push({ reason: 'unexpected-outcome', detail: `expected ${expected.status} ${expected.code}, got ${status}` });
  }
  return findings;
}

/** Why an error body breaks the documented shape, or undefined if it keeps it (spec 001). */
function errorBodyProblem(body: unknown): string | undefined {
  if (!isRecord(body) || Object.keys(body).join() !== 'error' || !isRecord(body['error'])) {
    return 'the body is not { error: { code, message } }';
  }
  const error = body['error'];
  const { code, message } = error;
  if (Object.keys(error).sort().join() !== 'code,message' || !isText(code) || !isText(message)) {
    return 'the error does not have exactly a code and a message';
  }
  if (STACK_FRAME.test(message)) {
    return 'the message contains a stack trace';
  }
  if (message.includes(PROMPT_MARKER)) {
    return 'the message contains the prompt marker';
  }
  return undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isText(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== '';
}
