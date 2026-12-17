// Decides whether one chat response of the load test failed, and by which rule (spec 007). Pure, and
// free of Node.js, k6 and Playwright, so the k6 script and the check examples import the same file.
import { MAX_REPLY_LENGTH } from '../app/shared/api-contract.ts';

export type LoadReason = 'no-answer' | 'not-ok' | 'invalid-body' | 'empty-reply' | 'reply-too-long' | 'wrong-mode';

export interface LoadFinding {
  reason: LoadReason;
  detail: string;
}

/** The faults that show a threshold failing, and only those (spec 007). */
export const LOAD_FAULTS = ['slow-answer', 'provider-error', 'too-long-answer'] as const;

export type LoadFault = (typeof LOAD_FAULTS)[number];

/** The fault of a run, nothing for an empty value, and an error for any other value. */
export function readLoadFault(value: string | undefined): LoadFault | undefined {
  if (value === undefined || value === '') {
    return undefined;
  }
  const fault = LOAD_FAULTS.find((candidate) => candidate === value);
  if (fault === undefined) {
    throw new Error(`LOAD_FAULT must be one of ${LOAD_FAULTS.join(', ')}, not "${value}".`);
  }
  return fault;
}

const MODES: readonly unknown[] = ['simulated', 'live'];

function parse(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

/**
 * The rules of spec 001's contract that a response breaks. The same rules as the P1 check, which k6
 * cannot load, plus `no-answer`: k6 reports a request with no response, a timeout included, as status 0.
 */
export function judgeResponse(status: number, body: string | null, error = ''): LoadFinding[] {
  if (status === 0) {
    return [{ reason: 'no-answer', detail: error === '' ? 'no response' : error }];
  }
  if (status !== 200) {
    return [{ reason: 'not-ok', detail: `status ${status}` }];
  }

  const parsed = parse(body ?? '');
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return [{ reason: 'invalid-body', detail: `the body is not an object: ${JSON.stringify(parsed)}` }];
  }
  const keys = Object.keys(parsed).sort();
  const reply: unknown = 'reply' in parsed ? parsed.reply : undefined;
  const mode: unknown = 'mode' in parsed ? parsed.mode : undefined;
  if (keys.join() !== 'mode,reply' || typeof reply !== 'string' || !MODES.includes(mode)) {
    return [{ reason: 'invalid-body', detail: `the body does not match the contract: ${JSON.stringify(parsed)}` }];
  }

  const findings: LoadFinding[] = [];
  if (reply.trim() === '') {
    findings.push({ reason: 'empty-reply', detail: JSON.stringify(reply) });
  }
  // Code points, as the contract counts them, so an emoji is one character.
  const length = [...reply].length;
  if (length > MAX_REPLY_LENGTH) {
    findings.push({ reason: 'reply-too-long', detail: `${length} characters, the limit is ${MAX_REPLY_LENGTH}` });
  }
  if (mode !== 'simulated') {
    findings.push({ reason: 'wrong-mode', detail: `mode is ${String(mode)}, the load test expects simulated` });
  }
  return findings;
}
