import { expect, test } from '@playwright/test';
import { checkGrounding } from '../support/checks/grounding.ts';
import { readValues } from '../support/checks/text-reader.ts';
import { priceText, shop } from '../support/shop.ts';

// Hand-written answers in other wordings than the simulated provider's. The facts in them come
// from shop.json, and the wording around them is what these examples test.

const NUMBER_NAMES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];

function pick<T>(items: readonly T[], index: number): T {
  const item = items[index];
  if (item === undefined) {
    throw new Error(`shop.json has no item at position ${index}`);
  }
  return item;
}

const mug = pick(shop.products, 0);
const headlamp = pick(shop.products, 1);
const tent = pick(shop.products, 5);
const standard = pick(shop.shipping, 0);
const express = pick(shop.shipping, 1);
const regular = pick(shop.returns, 0);

function inWords(value: number): string {
  return pick(NUMBER_NAMES, value);
}

test('reads a whole euro price', () => {
  const euros = tent.priceCents / 100;
  expect(Number.isInteger(euros), 'this example needs a product with a whole price').toBe(true);

  expect(readValues(`The ${tent.commonName} costs €${euros}.`)).toEqual([
    { kind: 'price', cents: tent.priceCents, item: { kind: 'product', id: tent.id }, text: `€${euros}` },
  ]);
});

test('reads a price with a decimal comma after EUR', () => {
  const amount = priceText(mug.priceCents).replace('.', ',');

  expect(readValues(`It is EUR ${amount} for the ${mug.name}.`)).toMatchObject([
    { kind: 'price', cents: mug.priceCents, item: { kind: 'product', id: mug.id } },
  ]);
});

test('reads a price written with euros after the amount', () => {
  expect(readValues(`That ${mug.commonName} is ${priceText(mug.priceCents)} euros.`)).toMatchObject([
    { kind: 'price', cents: mug.priceCents, item: { kind: 'product', id: mug.id } },
  ]);
});

test('reads a day range with an en dash', () => {
  const { min, max } = standard.deliveryDays;

  expect(readValues(`Standard delivery takes ${min}–${max} days.`)).toMatchObject([
    { kind: 'delivery-time', days: { min, max }, item: { kind: 'shipping', id: standard.id } },
  ]);
});

test('reads a day range written in words', () => {
  const { min, max } = standard.deliveryDays;

  expect(readValues(`With standard shipping, expect ${inWords(min)} to ${inWords(max)} business days.`)).toMatchObject([
    { kind: 'delivery-time', days: { min, max }, item: { kind: 'shipping', id: standard.id } },
  ]);
});

test('reads a day range written with between', () => {
  const { min, max } = express.deliveryDays;

  expect(readValues(`Express orders arrive in between ${min} and ${max} days.`)).toMatchObject([
    { kind: 'delivery-time', days: { min, max }, item: { kind: 'shipping', id: express.id } },
  ]);
});

test('reads a single day count as a delivery time', () => {
  const days = standard.deliveryDays.max - 1;

  expect(readValues(`Standard delivery takes ${days} days.`)).toMatchObject([
    { kind: 'delivery-time', days: { min: days, max: days }, item: { kind: 'shipping', id: standard.id } },
  ]);
});

test('reads days in a sentence about returns as a return period, not a delivery time', () => {
  expect(readValues(`You can send regular items back for a refund within ${regular.days} days.`)).toEqual([
    { kind: 'return-period', days: regular.days, item: { kind: 'return-policy', id: regular.id }, text: `${regular.days} days` },
  ]);
});

test('attributes two prices in one sentence to their own items', () => {
  const answer = `The ${mug.commonName} costs €${priceText(mug.priceCents)} and the ${headlamp.commonName} €${priceText(headlamp.priceCents)}.`;

  expect(readValues(answer)).toMatchObject([
    { kind: 'price', cents: mug.priceCents, item: { kind: 'product', id: mug.id } },
    { kind: 'price', cents: headlamp.priceCents, item: { kind: 'product', id: headlamp.id } },
  ]);
});

test('ignores numbers that are not prices or days', () => {
  expect(readValues(`The ${tent.commonName} sleeps two people, and the ${mug.commonName} holds 350 ml.`)).toEqual([]);
});

// checkGrounding on hand-written answers: the same rules as the API tests, on other wordings.

const askMugPrice = [{ kind: 'product-price', id: mug.id }] as const;

test('accepts a single day count inside the delivery range', () => {
  const days = standard.deliveryDays.max - 1;

  expect(checkGrounding(`Standard delivery takes ${days} days.`, [{ kind: 'delivery-time', id: standard.id }])).toEqual([]);
});

test('flags a real price given for the wrong product', () => {
  const answer = `The ${mug.commonName} costs €${priceText(headlamp.priceCents)}.`;

  expect(checkGrounding(answer, [{ kind: 'product-price', id: headlamp.id }])).toContainEqual(
    expect.objectContaining({ reason: 'misattributed-value' }),
  );
});

test('flags a price that no item has', () => {
  const prices = [...shop.products, ...shop.shipping].map(({ priceCents }) => priceCents);
  let invented = mug.priceCents + 1;
  while (prices.includes(invented)) {
    invented += 1;
  }

  expect(checkGrounding(`The ${mug.commonName} costs €${priceText(invented)}.`, askMugPrice)).toContainEqual(
    expect.objectContaining({ reason: 'invented-value' }),
  );
});

test('flags an answer without the price it was asked for', () => {
  expect(checkGrounding(`The ${mug.commonName} is enamel and holds 350 ml.`, askMugPrice)).toEqual([
    expect.objectContaining({ reason: 'missing-fact' }),
  ]);
});
