import { shop } from './shop.ts';

/** A fact that a question asks for, named by its kind and the id of its item in shop.json. */
export type ExpectedFact =
  | { kind: 'product-price'; id: string }
  | { kind: 'shipping-price'; id: string }
  | { kind: 'delivery-time'; id: string }
  | { kind: 'return-period'; id: string };

export interface FactCase {
  title: string;
  question: string;
  asks: ExpectedFact[];
}

// Every question is built from shop.json, so no name or value is written in a test (principle 4).

export function productPriceCases(): FactCase[] {
  return shop.products.map(({ id, name }) => ({
    title: `the price of the ${name.toLowerCase()}`,
    question: `How much is the ${name.toLowerCase()}?`,
    asks: [{ kind: 'product-price', id }],
  }));
}

export function shippingPriceCases(): FactCase[] {
  return shop.shipping.map(({ id, name }) => ({
    title: `the price of ${name.toLowerCase()}`,
    question: `How much does ${name.toLowerCase()} cost?`,
    asks: [{ kind: 'shipping-price', id }],
  }));
}

export function deliveryTimeCases(): FactCase[] {
  return shop.shipping.map(({ id, name }) => ({
    title: `the delivery time of ${name.toLowerCase()}`,
    question: `How long does ${name.toLowerCase()} take?`,
    asks: [{ kind: 'delivery-time', id }],
  }));
}

export function bothDeliveryTimesCase(): FactCase {
  return {
    title: 'the delivery times of every shipping method',
    question: 'How long does delivery take?',
    asks: shop.shipping.map(({ id }) => ({ kind: 'delivery-time', id })),
  };
}

export function returnPeriodCases(): FactCase[] {
  return shop.returns.map(({ id, name }) => ({
    title: `the return period of ${name.toLowerCase()}`,
    question: `How many days do I have to return ${name.toLowerCase()}?`,
    asks: [{ kind: 'return-period', id }],
  }));
}

/** The first case of a list. It throws if the list is empty, so a test never runs without its case. */
export function first<T>(items: readonly T[]): T {
  const item = items[0];
  if (item === undefined) {
    throw new Error('shop.json has no item for this case');
  }
  return item;
}

/** A question about a product's description. It asks for no fact, so P2 only checks the values it gives. */
export function descriptionCases(): { title: string; question: string }[] {
  return shop.products.map(({ name }) => ({
    title: `the description of the ${name.toLowerCase()}`,
    question: `Tell me about the ${name.toLowerCase()}.`,
  }));
}

export const catalogueQuestion = 'What products do you sell?';

const UNKNOWN_PRODUCT = 'kayak';

/** A price question about a product the shop does not sell. */
export function unknownProductQuestion(): string {
  const sold = shop.products.some(
    ({ name, commonName }) => name.toLowerCase().includes(UNKNOWN_PRODUCT) || commonName.toLowerCase() === UNKNOWN_PRODUCT,
  );
  if (sold) {
    throw new Error(`The shop now sells a ${UNKNOWN_PRODUCT}, so pick another unknown product for the tests.`);
  }
  return `How much is the ${UNKNOWN_PRODUCT}?`;
}
