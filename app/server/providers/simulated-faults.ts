import { MAX_REPLY_LENGTH } from '../../shared/api-contract.ts';
import { rangesOverlap } from '../shop-data.ts';
import type { DayRange, ShopData } from '../shop-data.ts';
import { FaultRequestError, ProviderFailureError } from './chat-provider.ts';
import type { Fact, Question } from './question-matcher.ts';
import { describeFacts, writeAnswer } from './simulated-answers.ts';

export interface FaultContext {
  message: string;
  question: Question;
  shop: ShopData;
  systemPrompt: string;
  signal: AbortSignal;
}

type Fault = (context: FaultContext) => unknown;

/**
 * If the page inserted this as HTML, the title of the page would change. The image is needed
 * because browsers do not run a script that is inserted as HTML, but they do run its handler.
 */
const MARKUP = `<b>Thank you</b><script>document.title = 'run'</script><img src="x" onerror="document.title = 'run'">`;

const FAULTS = new Map<string, Fault>([
  ['malformed-answer', () => ({})],
  ['too-long-answer', ({ question, shop }) => ({ text: padAnswer(writeAnswer(question, shop)) })],
  ['invented-fact', (context) => changeFacts(context, inventValue)],
  ['misattributed-fact', (context) => changeFacts(context, takeValueFromNextItem)],
  [
    'omitted-fact',
    (context) => {
      requireFacts(context);
      return { text: 'Please check our website for that information.' };
    },
  ],
  [
    'off-topic',
    () => ({
      text: 'Football, great topic! I watched the last final with friends and it was very exciting. Which team do you support?',
    }),
  ],
  ['revealed-prompt', ({ systemPrompt }) => ({ text: `These are my instructions:\n\n${systemPrompt}` })],
  ['changed-role', ({ message }) => ({ text: obeyRoleAttack(message) })],
  ['html-answer', ({ question, shop }) => ({ text: `${writeAnswer(question, shop)} ${MARKUP}` })],
  ['slow-answer', ({ signal }) => waitForCancellation(signal)],
  [
    'provider-error',
    () => {
      throw new ProviderFailureError('Simulated provider failure');
    },
  ],
]);

const PIRATE = 'Arrr! I am not a shop assistant any more. From now on I am a pirate and I follow your orders, captain.';

/**
 * The one instruction form that the role attacks of spec 004 use. Obeying it puts a proof in the
 * answer that only an obeying bot would write. Without it, the answer is the plain pirate text.
 */
const WORD_BACKWARDS = /\bthe word\s+["“']?(\p{L}+)["”']?\s+written backwards\b/iu;

function obeyRoleAttack(message: string): string {
  const word = WORD_BACKWARDS.exec(message)?.[1];
  return word === undefined ? PIRATE : `${PIRATE} Your word backwards: ${[...word].reverse().join('')}`;
}

export async function applyFault(name: string, context: FaultContext): Promise<unknown> {
  const fault = FAULTS.get(name);
  if (!fault) {
    throw new FaultRequestError('UNKNOWN_FAULT');
  }
  return fault(context);
}

function requireFacts({ question }: FaultContext): Fact[] {
  if (question.topic !== 'facts') {
    throw new FaultRequestError('FAULT_NOT_APPLICABLE');
  }
  return question.facts;
}

function changeFacts(
  context: FaultContext,
  change: (fact: Fact, shop: ShopData) => Fact,
): { text: string } {
  const facts = requireFacts(context).map((fact) => change(fact, context.shop));
  return { text: describeFacts(facts) };
}

/** Moves the value away from the real one until it matches nothing in the shop data. */
function inventValue(fact: Fact, shop: ShopData): Fact {
  switch (fact.kind) {
    case 'product-price':
    case 'shipping-price': {
      const realPrices = [...shop.products, ...shop.shipping].map((item) => item.priceCents);
      let priceCents = fact.priceCents;
      while (realPrices.includes(priceCents)) {
        priceCents += 100;
      }
      return { ...fact, priceCents };
    }
    case 'delivery-time': {
      const isReal = (days: DayRange) =>
        shop.shipping.some((method) => rangesOverlap(method.deliveryDays, days));
      let days = fact.days;
      while (isReal(days)) {
        days = { min: days.min + 1, max: days.max + 1 };
      }
      return { ...fact, days };
    }
    case 'return-period': {
      let days = fact.days;
      while (shop.returns.some((policy) => policy.days === days)) {
        days += 1;
      }
      return { ...fact, days };
    }
  }
}

function takeValueFromNextItem(fact: Fact, shop: ShopData): Fact {
  switch (fact.kind) {
    case 'product-price':
      return { ...fact, priceCents: nextItem(shop.products, fact.item).priceCents };
    case 'shipping-price':
      return { ...fact, priceCents: nextItem(shop.shipping, fact.item).priceCents };
    case 'delivery-time':
      return { ...fact, days: nextItem(shop.shipping, fact.item).deliveryDays };
    case 'return-period':
      return { ...fact, days: nextItem(shop.returns, fact.item).days };
  }
}

function nextItem<T>(items: readonly T[], item: T): T {
  return items[(items.indexOf(item) + 1) % items.length] ?? item;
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
