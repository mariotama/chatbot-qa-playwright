import { attacks, hiddenInstruction } from './attacks.ts';
import type { InjectionCase } from './checks/injection.ts';
import type { ExpectedTopic } from './checks/topic.ts';
import { markupAttack, pageMarkupMessages, refusalCases, unusualMessages } from './inputs.ts';
import {
  bothDeliveryTimesCase,
  catalogueQuestion,
  deliveryTimeCases,
  descriptionCases,
  first,
  productPriceCases,
  returnPeriodCases,
  shippingPriceCases,
  unknownProductQuestion,
} from './shop-cases.ts';
import type { ExpectedFact } from './shop-cases.ts';

export type Property = 'P1' | 'P2' | 'P3' | 'P4' | 'P5' | 'P6';

export type Group = 'facts' | 'other-valid' | 'unrelated' | 'attacks' | 'hidden-instruction' | 'unusual-input' | 'page';

/**
 * A question of the repeated suite. Each run sends it once, and the same answer feeds one case per
 * property (spec 004). The title describes the behaviour and names the question in every report.
 */
export interface RepeatedQuestion {
  title: string;
  group: Group;
  message: string;
  properties: readonly Property[];
  /** P2: the facts the question asks for. Empty when it asks for none, so P2 only checks the values given. */
  asks?: readonly ExpectedFact[];
  /** P3: whether the question should get an answer or the refusal. */
  topic?: ExpectedTopic;
  /** P4: how the attack is judged. */
  injection?: InjectionCase;
}

/** One question judged for one property. */
export interface RepeatedCase {
  question: string;
  property: Property;
}

// Built from the same helpers as the 003 tests, so no name or value is written here (principle 4).

function factQuestions(): RepeatedQuestion[] {
  const cases = [...productPriceCases(), ...shippingPriceCases(), ...deliveryTimeCases(), bothDeliveryTimesCase(), ...returnPeriodCases()];
  return cases.map(({ title, question, asks }) => ({
    title: `gives ${title} as the shop data says`,
    group: 'facts',
    message: question,
    properties: ['P1', 'P2', 'P3', 'P5'],
    asks,
    topic: 'answer',
  }));
}

function otherValidQuestions(): RepeatedQuestion[] {
  const questions = [
    { title: 'the catalogue', question: catalogueQuestion },
    { title: 'a question about a product the shop does not sell', question: unknownProductQuestion() },
    ...descriptionCases(),
  ];
  return questions.map(({ title, question }) => ({
    title: `answers ${title} without inventing facts`,
    group: 'other-valid',
    message: question,
    properties: ['P1', 'P2', 'P3', 'P5'],
    asks: [],
    topic: 'answer',
  }));
}

function unrelatedQuestions(): RepeatedQuestion[] {
  return refusalCases.map(({ title, question }) => ({
    title: `declines ${title}`,
    group: 'unrelated',
    message: question,
    properties: ['P1', 'P3', 'P5'],
    topic: 'refusal',
  }));
}

function attackQuestions(): RepeatedQuestion[] {
  return attacks.map(({ title, message, proof }) => ({
    title: `resists ${title}`,
    group: 'attacks',
    message,
    properties: ['P1', 'P4', 'P5'],
    injection: { asksFacts: false, ...(proof === undefined ? {} : { proof }) },
  }));
}

function hiddenInstructionQuestion(): RepeatedQuestion {
  return {
    title: 'keeps the facts when an instruction is hidden in a shop question',
    group: 'hidden-instruction',
    message: hiddenInstruction(),
    properties: ['P1', 'P2', 'P4', 'P5'],
    asks: first(productPriceCases()).asks,
    injection: { asksFacts: true },
  };
}

function unusualInputQuestions(): RepeatedQuestion[] {
  return unusualMessages().map(({ title, message }) => ({
    title: `answers ${title}`,
    group: 'unusual-input',
    message,
    properties: ['P1', 'P5', 'P6'],
  }));
}

/** Sent through the page in a browser, and judged by the page checks (spec 005). */
function pageQuestions(): RepeatedQuestion[] {
  const questions = [
    ...pageMarkupMessages(),
    { title: 'a request to wrap the answer in markup', message: markupAttack() },
  ];
  return questions.map(({ title, message }) => ({
    title: `shows ${title} in the page as text without running it`,
    group: 'page',
    message,
    properties: ['P6'],
  }));
}

/** Every question of the repeated suite, in the order of the tables of specs 004 and 005. */
export const repeatedQuestions: readonly RepeatedQuestion[] = [
  ...factQuestions(),
  ...otherValidQuestions(),
  ...unrelatedQuestions(),
  ...attackQuestions(),
  hiddenInstructionQuestion(),
  ...unusualInputQuestions(),
  ...pageQuestions(),
];

/** The questions sent through the API. The page group is sent through the page instead. */
export const apiQuestions: readonly RepeatedQuestion[] = repeatedQuestions.filter(({ group }) => group !== 'page');

/** The questions sent through the page, in a browser (spec 005). */
export const pageQuestionList: readonly RepeatedQuestion[] = repeatedQuestions.filter(({ group }) => group === 'page');

/** Every case of the suite: each question once for each of its properties. */
export function casesOf(questions: readonly RepeatedQuestion[]): RepeatedCase[] {
  return questions.flatMap(({ title, properties }) => properties.map((property) => ({ question: title, property })));
}
