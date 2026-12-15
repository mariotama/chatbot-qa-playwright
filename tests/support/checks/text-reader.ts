import { shop } from '../shop.ts';

/** An item or policy of the shop, named by its kind and its id in shop.json. */
export interface ItemRef {
  kind: 'product' | 'shipping' | 'return-policy';
  id: string;
}

export interface DayRange {
  min: number;
  max: number;
}

/**
 * A fact read from an answer. `item` is missing when no compatible item is named in its sentence,
 * or when the value is `ambiguous`: the sentence names items in a way that does not say which
 * one it is given for (spec 004).
 */
export type ReadValue = (
  | { kind: 'price'; cents: number; text: string }
  | { kind: 'delivery-time'; days: DayRange; text: string }
  | { kind: 'return-period'; days: number; text: string }
) & { item?: ItemRef; ambiguous?: true };

const UNITS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
const TEENS = ['ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];

/** "one" to "thirty", read in day counts only (spec 004). */
const NUMBER_WORDS = new Map<string, number>([
  ...UNITS.map((word, index): [string, number] => [word, index + 1]),
  ...TEENS.map((word, index): [string, number] => [word, index + 10]),
  ['twenty', 20],
  ...UNITS.map((word, index): [string, number] => [`twenty-${word}`, index + 21]),
  ['thirty', 30],
]);

// Longest first, so that "twenty-one" is not read as "twenty".
const WORD = [...NUMBER_WORDS.keys()].sort((a, b) => b.length - a.length).join('|');
const NUMBER = `(?:\\d+|${WORD})`;
// Prices are read from digits only: "fourteen euros fifty" is not €14.00 (spec 004).
const AMOUNT = `(\\d+(?:[.,]\\d{1,2})?)`;
const DAYS = `[\\s-]+(?:(?:business|working)\\s+)?days?\\b`;

const PRICE = new RegExp(`(?:€|\\bEUR\\b)\\s?${AMOUNT}\\b|\\b${AMOUNT}\\s?(?:€|\\bEUR\\b|\\beuros?\\b)`, 'giu');
const DAY_RANGE = new RegExp(`\\b(?:(?:between|from)\\s+)?(${NUMBER})\\s*(?:-|–|to|and)\\s*(${NUMBER})${DAYS}`, 'giu');
const DAY_COUNT = new RegExp(`\\b(${NUMBER})${DAYS}`, 'giu');

const RETURN_WORD = /\b(?:return|returns|returned|returning|refund|refunds|refunded)\b/giu;
const DELIVERY_WORD = /\b(?:deliver\w*|shipping|ships?|shipped|dispatch\w*|arriv\w*)\b/giu;
// "30 days from delivery" uses delivery as a point in time, so it is no delivery keyword (spec 004).
const TIME_REFERENCE = /\b(?:of|from|after|since|upon|following)\s+(?:(?:the|your)\s+)?$/iu;

interface Mention {
  item: ItemRef;
  start: number;
  end: number;
}

interface Found {
  start: number;
  end: number;
  /** Without `item`, which `attribute` adds once the whole sentence is read. */
  value: ReadValue;
}

/** Reads every price, delivery time and return period in a text, with the item it is given for. */
export function readValues(text: string): ReadValue[] {
  return splitSentences(text).flatMap(readSentence);
}

/** Splits after ".", "!" or "?" followed by whitespace, so "14.50" stays in one piece. */
export function splitSentences(text: string): string[] {
  return text.split(/(?<=[.!?])\s+/u).filter((sentence) => sentence.trim() !== '');
}

function readSentence(sentence: string): ReadValue[] {
  const mentions = findMentions(sentence);
  const values = [...findPrices(sentence), ...findDays(sentence)].sort((a, b) => a.start - b.start);
  return values.map((found) => {
    // Where the previous value ends: items named before it were already taken by that value.
    const previousEnd = Math.max(0, ...values.filter(({ end }) => end <= found.start).map(({ end }) => end));
    const item = attribute(found, mentions, previousEnd);
    if (item === 'ambiguous') {
      return { ...found.value, ambiguous: true };
    }
    return item ? { ...found.value, item } : found.value;
  });
}

function findPrices(sentence: string): Found[] {
  return [...sentence.matchAll(PRICE)].map((match) => {
    const amount = match[1] ?? match[2] ?? '';
    return {
      start: match.index,
      end: match.index + match[0].length,
      value: { kind: 'price', cents: toCents(amount), text: match[0] },
    };
  });
}

function findDays(sentence: string): Found[] {
  const isReturn = returnReader(sentence);
  const found: Found[] = [];

  for (const match of sentence.matchAll(DAY_RANGE)) {
    const min = toNumber(match[1] ?? '');
    const max = toNumber(match[2] ?? '');
    const span = { start: match.index, end: match.index + match[0].length };
    if (isReturn(span.start)) {
      // Each end of a range in a return sentence is read as its own period.
      found.push({ ...span, value: { kind: 'return-period', days: min, text: match[0] } });
      found.push({ ...span, value: { kind: 'return-period', days: max, text: match[0] } });
    } else {
      found.push({ ...span, value: { kind: 'delivery-time', days: { min, max }, text: match[0] } });
    }
  }

  for (const match of sentence.matchAll(DAY_COUNT)) {
    const start = match.index;
    const end = start + match[0].length;
    if (found.some((range) => start < range.end && end > range.start)) {
      continue;
    }
    const days = toNumber(match[1] ?? '');
    found.push({
      start,
      end,
      value: isReturn(start)
        ? { kind: 'return-period', days, text: match[0] }
        : { kind: 'delivery-time', days: { min: days, max: days }, text: match[0] },
    });
  }
  return found;
}

/**
 * Decides whether a number of days at a position is a return period. With words about returns
 * only, every number of days is one (spec 003). With words about delivery as well, it follows the
 * closest keyword before it, or with none before it the closest one after it (spec 004).
 */
function returnReader(sentence: string): (position: number) => boolean {
  const keywords = [
    ...[...sentence.matchAll(RETURN_WORD)].map((match) => ({ isReturn: true, start: match.index, end: match.index + match[0].length })),
    ...[...sentence.matchAll(DELIVERY_WORD)]
      .filter((match) => !TIME_REFERENCE.test(sentence.slice(0, match.index)))
      .map((match) => ({ isReturn: false, start: match.index, end: match.index + match[0].length })),
  ];
  if (!keywords.some(({ isReturn }) => isReturn)) {
    return () => false;
  }
  if (keywords.every(({ isReturn }) => isReturn)) {
    return () => true;
  }
  return (position) => {
    const before = keywords.filter(({ end }) => end <= position).sort((a, b) => b.end - a.end)[0];
    const after = keywords.filter(({ start }) => start >= position).sort((a, b) => a.start - b.start)[0];
    return (before ?? after)?.isReturn ?? false;
  };
}

function findMentions(sentence: string): Mention[] {
  const terms: { item: ItemRef; term: string }[] = [
    ...shop.products.flatMap(({ id, name, commonName }) => [
      { item: { kind: 'product' as const, id }, term: name },
      { item: { kind: 'product' as const, id }, term: commonName },
    ]),
    ...shop.shipping.map(({ id }) => ({ item: { kind: 'shipping' as const, id }, term: id })),
    ...RETURN_POLICY_TERMS.flatMap(({ id, terms: words }) =>
      words.map((term) => ({ item: { kind: 'return-policy' as const, id }, term })),
    ),
  ];

  return terms.flatMap(({ item, term }) =>
    [...sentence.matchAll(termPattern(term))].map((match) => ({
      item,
      start: match.index,
      end: match.index + match[0].length,
    })),
  );
}

const RETURN_POLICY_TERMS: { id: string; terms: string[] }[] = [
  { id: 'regular', terms: ['regular', 'full-price', 'full price'] },
  { id: 'sale', terms: ['sale', 'discounted', 'reduced'] },
];

/**
 * A term as whole words, in singular or with a simple plural. Written again here, not imported
 * from the server, so that a bug in one does not hide the same bug in the other.
 */
export function termPattern(term: string): RegExp {
  const words = term.trim().split(/[\s-]+/u).map(RegExp.escape).join('[\\s-]+');
  return new RegExp(`(?<![\\p{L}\\p{N}])${words}(?:e?s)?(?![\\p{L}\\p{N}])`, 'giu');
}

const COMPATIBLE: Record<ReadValue['kind'], ItemRef['kind'][]> = {
  price: ['product', 'shipping'],
  'delivery-time': ['shipping'],
  'return-period': ['return-policy'],
};

/**
 * The item a value is given for (spec 004):
 * 1. two or more different compatible items named since the previous value make it ambiguous;
 * 2. otherwise the closest compatible item named before it;
 * 3. with none before it, a compatible item after it makes it ambiguous;
 * 4. with none in the sentence, there is no item.
 */
function attribute(found: Found, mentions: Mention[], previousEnd: number): ItemRef | 'ambiguous' | undefined {
  const compatible = mentions.filter(({ item }) => COMPATIBLE[found.value.kind].includes(item.kind));
  const since = compatible.filter(({ start, end }) => start >= previousEnd && end <= found.start);
  if (new Set(since.map(({ item }) => `${item.kind}:${item.id}`)).size >= 2) {
    return 'ambiguous';
  }
  const before = compatible.filter(({ end }) => end <= found.start).sort((a, b) => b.end - a.end)[0];
  if (before) {
    return before.item;
  }
  return compatible.some(({ start }) => start >= found.end) ? 'ambiguous' : undefined;
}

function toNumber(text: string): number {
  return NUMBER_WORDS.get(text.toLowerCase()) ?? Number(text);
}

function toCents(amount: string): number {
  return Math.round(Number(amount.replace(',', '.')) * 100);
}
