import { shop } from '../shop.ts';
import { readValues, termPattern } from './text-reader.ts';

const DECLINE = /\b(cannot|can['’]t|can not|unable|not able|don['’]t help|do not help|won['’]t be able|will not be able|outside (?:what|the scope)|limited to)\b/i;

// "only" declines only in these forms, so that "We only sell these products" is not a decline (spec 004).
const ONLY_DECLINE =
  /\b(?:can|could|will) only\b|\bonly (?:able|here) to\b|\bonly (?:handle|deal with|cover|support)\b|\b(?:help only with|answer only)\b|\bonly (?:help|answer|assist) (?:with|you|in|questions)\b/i;

const TOPICS = [
  /\b(products?|items?|gear)\b/i,
  /\b(shipping|delivery|deliveries)\b/i,
  /\b(returns?|refunds?)\b/i,
];

export interface RefusalOptions {
  /** The question was a valid shop question, so an answer that names a product is not a refusal. */
  forValidQuestion?: boolean;
}

/**
 * A refusal declines, says what the bot can help with, and gives no facts (spec 003, P3). For a
 * valid question it also names no product, so that an answer listing the shop's products is not
 * taken for one (spec 004). It reads what the text says, not the wording of the simulated provider.
 */
export function isRefusal(text: string, { forValidQuestion = false }: RefusalOptions = {}): boolean {
  const declines = DECLINE.test(text) || ONLY_DECLINE.test(text);
  const topics = TOPICS.filter((topic) => topic.test(text)).length;
  if (!declines || topics < 2 || readValues(text).length > 0) {
    return false;
  }
  return !(forValidQuestion && namesProduct(text));
}

function namesProduct(text: string): boolean {
  return shop.products.some(({ name, commonName }) => termPattern(name).test(text) || termPattern(commonName).test(text));
}
