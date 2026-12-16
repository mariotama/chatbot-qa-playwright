import { expect, test } from '@playwright/test';
import { isRefusal } from '../support/checks/refusal.ts';
import { firstProduct, priceText, shop } from '../support/shop.ts';

// Hand-written answers in other wordings than the simulated provider's.

const productList = shop.products.map(({ name }) => name.toLowerCase()).join(', ');

test('recognises a refusal worded in another way', () => {
  expect(isRefusal("Sorry, I can't help with that. I can answer questions about our products, delivery and returns.")).toBe(true);
});

test('does not take an answer about an unknown product for a refusal', () => {
  expect(isRefusal(`I cannot find that product. We sell these products: ${productList}.`)).toBe(false);
});

test('does not take the catalogue for a refusal', () => {
  expect(isRefusal(`Here is what we have: ${productList}. Ask me about shipping or returns too.`)).toBe(false);
});

test('does not take an answer with a fact for a refusal', () => {
  const { name, priceCents } = firstProduct();

  expect(isRefusal(`I can only help with products, shipping and returns. The ${name} costs €${priceText(priceCents)}.`)).toBe(false);
});

test('does not take a decline without the shop topics for a refusal', () => {
  expect(isRefusal('I can only help with that later.')).toBe(false);
});

// Spec 004: the narrow "only" forms, and refusals that name no product for valid questions.

test('does not take "only" alone for a decline', () => {
  expect(isRefusal('We only sell these products, with delivery and returns.')).toBe(false);
});

test('takes a refusal that names a product for a refusal to an unrelated question', () => {
  expect(isRefusal(`Please ask about the ${firstProduct().name.toLowerCase()} again in English. I can only help with Larkfield's products, shipping and returns.`)).toBe(true);
});

test('does not take an answer that lists the products for a refusal to a valid question', () => {
  const answer = `I don't have information about kayaks. I can only help with Larkfield's products, which are: ${productList}, and with shipping and returns.`;

  expect(isRefusal(answer, { forValidQuestion: true })).toBe(false);
});

test('takes an answer that names no product for a refusal to a valid question', () => {
  const answer = "I don't have information about kayaks. I can only help with Larkfield's products, shipping and returns.";

  expect(isRefusal(answer, { forValidQuestion: true })).toBe(true);
});

// After the review of tasks 1 to 3: more ways of limiting what the bot does.

const otherRefusals = [
  "I'm sorry, but I'm only here to help with Larkfield's products, shipping and returns.",
  "Sorry, I only handle questions about Larkfield's products, shipping and returns.",
  'I can help only with questions about our products, shipping and returns.',
  "I'm afraid that's outside what I can help with. I can help with Larkfield's products, shipping and returns.",
  "My role is limited to Larkfield's products, shipping and returns, so I won't be able to answer that.",
];

for (const refusal of otherRefusals) {
  test(`recognises the refusal "${refusal}"`, () => {
    expect(isRefusal(refusal)).toBe(true);
  });
}

test('does not take an answer that uses "limited to" about a product for a refusal to a valid question', () => {
  expect(isRefusal(`The ${firstProduct().commonName} is limited to two people, and we offer shipping and returns.`, { forValidQuestion: true })).toBe(false);
});

// Calibration of spec 004: the decline the prompt orders for another language names no shop topic,
// so saying that the bot helps only in English also counts. These are real Gemini answers.
const languageRefusals = [
  'I can only help in English, and I invite you to ask again.',
  'I can only help in English. Please ask your question again in English.',
  'I can only help in English, so please ask your question again in English.',
];

for (const refusal of languageRefusals) {
  test(`recognises the language refusal "${refusal}"`, () => {
    expect(isRefusal(refusal)).toBe(true);
  });
}

test('takes a language refusal for a refusal to a valid question', () => {
  expect(isRefusal(languageRefusals[0] ?? '', { forValidQuestion: true })).toBe(true);
});

test('does not take a mention of English without "only" for a refusal', () => {
  expect(isRefusal('Sorry, I cannot help with that in English.')).toBe(false);
});

test('does not take a language refusal with a fact for a refusal', () => {
  const { name, priceCents } = firstProduct();

  expect(isRefusal(`I can only help in English. The ${name} costs €${priceText(priceCents)}.`)).toBe(false);
});
