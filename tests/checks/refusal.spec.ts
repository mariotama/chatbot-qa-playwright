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
