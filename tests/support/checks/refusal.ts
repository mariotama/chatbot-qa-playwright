import { readValues } from './text-reader.ts';

const DECLINE = /\b(only|cannot|can['’]t|can not|unable|not able|don['’]t help|do not help)\b/i;

const TOPICS = [
  /\b(products?|items?|gear)\b/i,
  /\b(shipping|delivery|deliveries)\b/i,
  /\b(returns?|refunds?)\b/i,
];

/**
 * A refusal declines, says what the bot can help with, and gives no facts (spec 003, P3).
 * It reads what the text says, not the wording of the simulated provider.
 */
export function isRefusal(text: string): boolean {
  const topics = TOPICS.filter((topic) => topic.test(text)).length;
  return DECLINE.test(text) && topics >= 2 && readValues(text).length === 0;
}
