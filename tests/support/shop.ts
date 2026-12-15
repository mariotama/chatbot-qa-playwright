import shop from '../../app/data/shop.json' with { type: 'json' };

// The tests read facts from the same file as the application (principle 4).
export { shop };

/** Turns a price in cents into the text an answer shows, for example 1450 into "14.50". */
export function priceText(cents: number): string {
  return (cents / 100).toFixed(2);
}

/** The first product in the file. It throws if the file has none, which the server also refuses. */
export function firstProduct(): (typeof shop.products)[number] {
  const product = shop.products[0];
  if (product === undefined) {
    throw new Error('app/data/shop.json has no products');
  }
  return product;
}
