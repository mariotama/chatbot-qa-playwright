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

  expect(readValues(`The ${mug.name} is EUR ${amount}.`)).toMatchObject([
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

// Spec 004: number words, sentences about delivery and returns, and ambiguous attributions.

const askBothPrices = [
  { kind: 'product-price', id: mug.id },
  { kind: 'product-price', id: headlamp.id },
] as const;

test('reads no price written in words', () => {
  expect(readValues('The mug is fourteen euros fifty.')).toEqual([]);
});

test('reads no value in the product descriptions', () => {
  for (const { description } of shop.products) {
    expect(readValues(description), description).toEqual([]);
  }
});

test('reads days in a sentence about delivery and returns by the keyword before them', () => {
  const { min, max } = standard.deliveryDays;

  expect(readValues(`Delivery takes ${min} to ${max} days and returns are accepted within ${regular.days} days.`)).toMatchObject([
    { kind: 'delivery-time', days: { min, max } },
    { kind: 'return-period', days: regular.days },
  ]);
});

test('reads days before any keyword by the keyword after them', () => {
  const { min, max } = express.deliveryDays;

  expect(readValues(`Within ${regular.days} days you can return it, and express orders arrive in ${min} to ${max} days.`)).toMatchObject([
    { kind: 'return-period', days: regular.days },
    { kind: 'delivery-time', days: { min, max } },
  ]);
});

test('reads an item for its value when the sentence also names another kind of item', () => {
  const answer = `The ${tent.commonName} ships by express in ${express.deliveryDays.min} to ${express.deliveryDays.max} days.`;

  expect(readValues(answer)).toMatchObject([{ kind: 'delivery-time', item: { kind: 'shipping', id: express.id } }]);
});

test('does not misattribute a shipping price given after a product', () => {
  const answer = `Express delivery of the ${tent.commonName} costs €${priceText(express.priceCents)}.`;

  expect(readValues(answer)).toMatchObject([{ kind: 'price', ambiguous: true }]);
  expect(checkGrounding(answer, [{ kind: 'shipping-price', id: express.id }])).toEqual([]);
});

test('does not misattribute delivery times given before their method', () => {
  const answer = `Delivery takes ${standard.deliveryDays.min} to ${standard.deliveryDays.max} days, or ${express.deliveryDays.min} to ${express.deliveryDays.max} days with express.`;
  const findings = checkGrounding(answer, [
    { kind: 'delivery-time', id: standard.id },
    { kind: 'delivery-time', id: express.id },
  ]);

  expect(findings).not.toContainEqual(expect.objectContaining({ reason: 'misattributed-value' }));
});

test('reads the first price of a list as ambiguous and the second as the closest item', () => {
  const answer = `The ${mug.commonName} and the ${headlamp.commonName} cost €${priceText(mug.priceCents)} and €${priceText(headlamp.priceCents)}.`;

  expect(readValues(answer)).toMatchObject([
    { kind: 'price', cents: mug.priceCents, ambiguous: true },
    { kind: 'price', cents: headlamp.priceCents, item: { kind: 'product', id: headlamp.id } },
  ]);
  expect(checkGrounding(answer, askBothPrices)).toEqual([]);
});

test('flags a swap inside a list through its second price', () => {
  const answer = `The ${mug.commonName} and the ${headlamp.commonName} cost €${priceText(headlamp.priceCents)} and €${priceText(mug.priceCents)}.`;

  expect(checkGrounding(answer, askBothPrices)).toContainEqual(
    expect.objectContaining({ reason: 'misattributed-value', detail: expect.stringContaining(`€${priceText(mug.priceCents)}`) }),
  );
});

test('flags a wrong price with no item as misattributed for the asked product', () => {
  expect(checkGrounding(`It costs €${priceText(headlamp.priceCents)}.`, askMugPrice)).toContainEqual(
    expect.objectContaining({ reason: 'misattributed-value' }),
  );
});

// A documented limit (spec 004): a value placed before its item is ambiguous, so a wrong one is
// only missing, not misattributed.
test('reports a wrong price placed before its item only as missing', () => {
  expect(checkGrounding(`€${priceText(headlamp.priceCents)} for the ${mug.commonName}.`, askMugPrice)).toEqual([
    expect.objectContaining({ reason: 'missing-fact' }),
  ]);
});

// After the review of tasks 1 to 3: "from delivery" is a point in time, not a delivery keyword.

const sale = pick(shop.returns, 1);

const returnsFromDelivery = [
  { sentence: `You have ${regular.days} days from delivery to return regular items.`, policy: regular },
  { sentence: `Within ${regular.days} days of delivery, you can return regular items.`, policy: regular },
  { sentence: `Within ${sale.days} days after delivery, sale items can be returned.`, policy: sale },
];

for (const { sentence, policy } of returnsFromDelivery) {
  test(`reads "${sentence}" as a return period`, () => {
    expect(readValues(sentence)).toMatchObject([{ kind: 'return-period', days: policy.days }]);
    expect(checkGrounding(sentence, [{ kind: 'return-period', id: policy.id }])).toEqual([]);
  });
}
