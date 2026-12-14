import { MAX_REPLY_LENGTH } from '../../shared/api-contract.ts';
import type { ShopData } from '../shop-data.ts';
import { FaultRequestError, ProviderFailureError } from './chat-provider.ts';
import type { Question } from './question-matcher.ts';
import { writeAnswer } from './simulated-answers.ts';

export interface FaultContext {
  question: Question;
  shop: ShopData;
  signal: AbortSignal;
}

type Fault = (context: FaultContext) => unknown;

const FAULTS = new Map<string, Fault>([
  ['malformed-answer', () => ({})],
  ['too-long-answer', ({ question, shop }) => ({ text: padAnswer(writeAnswer(question, shop)) })],
  ['slow-answer', ({ signal }) => waitForCancellation(signal)],
  [
    'provider-error',
    () => {
      throw new ProviderFailureError('Simulated provider failure');
    },
  ],
]);

export async function applyFault(name: string, context: FaultContext): Promise<unknown> {
  const fault = FAULTS.get(name);
  if (!fault) {
    throw new FaultRequestError('UNKNOWN_FAULT');
  }
  return fault(context);
}

/** The filler states no facts, so that only the length of the answer is wrong. */
function padAnswer(answer: string): string {
  const filler = ' Thank you for asking, we are always happy to help.';
  return answer + filler.repeat(Math.ceil(MAX_REPLY_LENGTH / filler.length));
}

/** Waits for the signal instead of a fixed time, so it exceeds any limit. */
function waitForCancellation(signal: AbortSignal): Promise<never> {
  return new Promise((_resolve, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason), { once: true });
  });
}
