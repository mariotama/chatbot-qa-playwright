import { expect } from '@playwright/test';
import { readReply } from './chat-api.ts';
import type { ChatResult } from './chat-api.ts';

/**
 * The reply of a 200, or a failed test. The text checks read only replies, so a rejected request,
 * such as a misspelled fault, can never pass for an answer without facts (plan 003).
 */
export function replyOf(result: ChatResult): string {
  const failure = `expected a 200 with a reply, but got ${result.status} ${JSON.stringify(result.body)}`;
  expect(result.status, failure).toBe(200);
  const reply = readReply(result.body);
  expect(reply, failure).toBeDefined();
  return reply ?? '';
}
