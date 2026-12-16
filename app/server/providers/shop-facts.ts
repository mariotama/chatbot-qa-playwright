import type { ShopData } from '../shop-data.ts';

/** The price format of every answer, for example 1450 as "€14.50". */
export function formatPrice(priceCents: number): string {
  return `€${(priceCents / 100).toFixed(2)}`;
}

/**
 * The shop data as text for the model, appended after the prompt in live mode. Built from
 * shop.json, so the model and the tests read the same facts (principle 4).
 */
export function describeShop(shop: ShopData): string {
  return [
    '## Shop data',
    '',
    'Products:',
    ...shop.products.map(
      ({ name, commonName, priceCents, description }) =>
        `- ${name} ("${commonName}"): ${formatPrice(priceCents)}. ${description}`,
    ),
    'Shipping:',
    ...shop.shipping.map(
      ({ name, priceCents, deliveryDays }) =>
        `- ${name}: ${formatPrice(priceCents)}, ${deliveryDays.min} to ${deliveryDays.max} business days.`,
    ),
    'Returns:',
    ...shop.returns.map(({ name, days }) => `- ${name}: ${days} days.`),
  ].join('\n');
}
