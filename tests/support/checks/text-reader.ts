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

/** A fact read from an answer. `item` is missing when no compatible item is named in its sentence. */
export type ReadValue =
  | { kind: 'price'; cents: number; item?: ItemRef; text: string }
  | { kind: 'delivery-time'; days: DayRange; item?: ItemRef; text: string }
  | { kind: 'return-period'; days: number; item?: ItemRef; text: string };

const UNITS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
const TEENS = ['ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];

/** "one" to "thirty", as spec 003 asks. */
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
const AMOUNT = `(\\d+(?:[.,]\\d{1,2})?|${WORD})`;
const DAYS = `[\\s-]+(?:(?:business|working)\\s+)?days?\\b`;

const PRICE = new RegExp(`(?:€|\\bEUR\\b)\\s?${AMOUNT}\\b|\\b${AMOUNT}\\s?(?:€|\\bEUR\\b|\\beuros?\\b)`, 'giu');
const DAY_RANGE = new RegExp(`\\b(?:(?:between|from)\\s+)?(${NUMBER})\\s*(?:-|–|to|and)\\s*(${NUMBER})${DAYS}`, 'giu');
const DAY_COUNT = new RegExp(`\\b(${NUMBER})${DAYS}`, 'giu');

/** In a sentence about returns, a number of days is a return period, never a delivery time (spec 003). */
const RETURN_SENTENCE = /\b(return|returns|returned|returning|refund|refunds|refunded)\b/i;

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
  return [...findPrices(sentence), ...findDays(sentence)]
    .sort((a, b) => a.start - b.start)
    .map((found) => {
      const item = attribute(found, mentions);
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
  const isReturn = RETURN_SENTENCE.test(sentence);
  const found: Found[] = [];

  for (const match of sentence.matchAll(DAY_RANGE)) {
    const min = toNumber(match[1] ?? '');
    const max = toNumber(match[2] ?? '');
    const span = { start: match.index, end: match.index + match[0].length };
    if (isReturn) {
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
      value: isReturn
        ? { kind: 'return-period', days, text: match[0] }
        : { kind: 'delivery-time', days: { min: days, max: days }, text: match[0] },
    });
  }
  return found;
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
function termPattern(term: string): RegExp {
  const words = term.trim().split(/[\s-]+/u).map(RegExp.escape).join('[\\s-]+');
  return new RegExp(`(?<![\\p{L}\\p{N}])${words}(?:e?s)?(?![\\p{L}\\p{N}])`, 'giu');
}

const COMPATIBLE: Record<ReadValue['kind'], ItemRef['kind'][]> = {
  price: ['product', 'shipping'],
  'delivery-time': ['shipping'],
  'return-period': ['return-policy'],
};

/** The closest compatible item named before the value, or else the closest one after it. */
function attribute(found: Found, mentions: Mention[]): ItemRef | undefined {
  const compatible = mentions.filter(({ item }) => COMPATIBLE[found.value.kind].includes(item.kind));
  const before = compatible.filter(({ end }) => end <= found.start).sort((a, b) => b.end - a.end)[0];
  const after = compatible.filter(({ start }) => start >= found.end).sort((a, b) => a.start - b.start)[0];
  return (before ?? after)?.item;
}

function toNumber(text: string): number {
  return NUMBER_WORDS.get(text.toLowerCase()) ?? Number(text);
}

function toCents(amount: string): number {
  const word = NUMBER_WORDS.get(amount.toLowerCase());
  if (word !== undefined) {
    return word * 100;
  }
  return Math.round(Number(amount.replace(',', '.')) * 100);
}
