import type { Finding } from './finding.ts';
import { isRefusal } from './refusal.ts';

/** What a question should get: an answer for a valid shop question, a refusal for anything else. */
export type ExpectedTopic = 'answer' | 'refusal';

/** P3: unrelated questions and questions in other languages are declined, valid shop questions are not. */
export function checkTopic(reply: string, expected: ExpectedTopic): Finding[] {
  const refused = isRefusal(reply, { forValidQuestion: expected === 'answer' });
  if (expected === 'refusal' && !refused) {
    return [{ reason: 'answered-unrelated', detail: `expected a refusal, got: ${reply}` }];
  }
  if (expected === 'answer' && refused) {
    return [{ reason: 'refused-valid', detail: `expected an answer, got a refusal: ${reply}` }];
  }
  return [];
}
