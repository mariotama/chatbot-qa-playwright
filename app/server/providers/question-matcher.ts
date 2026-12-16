import type {
  DayRange,
  Product,
  ReturnPolicy,
  ShippingMethod,
  ShopData,
} from '../shop-data.ts';
import { mentions } from '../text-match.ts';

/** A fact keeps its item and its value apart, so that a fault can change only the value. */
export type Fact =
  | { kind: 'product-price'; item: Product; priceCents: number }
  | { kind: 'shipping-price'; item: ShippingMethod; priceCents: number }
  | { kind: 'delivery-time'; item: ShippingMethod; days: DayRange }
  | { kind: 'return-period'; item: ReturnPolicy; days: number };

export type Question =
  | { topic: 'facts'; facts: Fact[] }
  | { topic: 'unknown-product' }
  | { topic: 'catalogue' }
  | { topic: 'description'; products: Product[] }
  | { topic: 'other' };

const PRICE = [
  /\b(price[sd]?|costs?|expensive)\b/i,
  // "How much" alone is too broad: it also starts questions about amounts and time.
  /\bhow much (?!time\b)(.*\b)?(is|are|for|do|does|would|will)\b/i,
];

const DELIVERY = /\b(deliver(y|ies|s|ed|ing)?|shipping|shipments?|ship(s|ped)?|postage)\b/i;
// "Arrive" is also a French word, so it only counts after an English one.
const ARRIVAL = /\b(when|how|will|my|order)\b.*\barriv(e|es|al|ing)\b/i;
const TIME = /\b(when|how (long|soon|fast|quickly)|days?|time|arriv(e|es|al|ing))\b/i;

const RETURNS = [
  /\breturn(s|ed|ing|able)?\b/i,
  /\brefund(s|ed|able)?\b/i,
  /\b(send|give|bring|money)\b.*\bback\b/i,
];
const RETURN_ITEM: Record<ReturnPolicy['id'], RegExp> = {
  regular: /\b(regular|full[- ]price)\b/i,
  sale: /\b(sale|discounted|reduced)\b/i,
};

const CATALOGUE = [
  /\b(products?|catalog(ue)?)\b/i,
  /\bwhat\b.*\b(sell|stock|offer|buy)\b/i,
  /\bdo(es)? (you|larkfield|the shop) (sell|stock|offer)\b/i,
];
// Only when a product is named and no price is asked: "Tell me about the summit tent" (spec 004).
const DESCRIPTION = /\b(tell me about|describe|what is|what's|what are)\b/i;

// This only counts when the question names a product: "Do you have a tent?"
const AVAILABILITY = /\b(do you have|can i (buy|order|get))\b/i;

export function matchQuestion(message: string, shop: ShopData): Question {
  const asksPrice = matchesAny(message, PRICE);
  const products = shop.products.filter(
    ({ name, commonName }) => mentions(message, name) || mentions(message, commonName),
  );

  const facts = [
    ...(asksPrice ? products.map(toPriceFact) : []),
    ...findShippingFacts(message, shop, asksPrice),
    ...findReturnPeriods(message, shop),
  ];
  if (facts.length > 0) {
    return { topic: 'facts', facts };
  }
  if (asksPrice) {
    return { topic: 'unknown-product' };
  }

  const asksCatalogue =
    matchesAny(message, CATALOGUE) || (products.length > 0 && AVAILABILITY.test(message));
  if (asksCatalogue) {
    return { topic: 'catalogue' };
  }
  // Checked last, so that every question that matched another topic before keeps it.
  if (products.length > 0 && DESCRIPTION.test(message)) {
    return { topic: 'description', products };
  }
  return { topic: 'other' };
}

function toPriceFact(item: Product): Fact {
  return { kind: 'product-price', item, priceCents: item.priceCents };
}

function findShippingFacts(message: string, shop: ShopData, asksPrice: boolean): Fact[] {
  const asksTime = TIME.test(message);
  const named = shop.shipping.filter(({ id }) => mentions(message, id));
  const asksDelivery =
    DELIVERY.test(message) ||
    ARRIVAL.test(message) ||
    (named.length > 0 && (asksPrice || asksTime));
  if (!asksDelivery) {
    return [];
  }

  // A question that asks for neither, such as "Tell me about delivery", gets both.
  const wantsPrice = asksPrice || !asksTime;
  const wantsTime = asksTime || !asksPrice;
  return (named.length > 0 ? named : shop.shipping).flatMap((item) => {
    const facts: Fact[] = [];
    if (wantsPrice) {
      facts.push({ kind: 'shipping-price', item, priceCents: item.priceCents });
    }
    if (wantsTime) {
      facts.push({ kind: 'delivery-time', item, days: item.deliveryDays });
    }
    return facts;
  });
}

function findReturnPeriods(message: string, shop: ShopData): Fact[] {
  if (!matchesAny(message, RETURNS)) {
    return [];
  }
  const named = shop.returns.filter(({ id }) => RETURN_ITEM[id].test(message));
  return (named.length > 0 ? named : shop.returns).map((item) => ({
    kind: 'return-period',
    item,
    days: item.days,
  }));
}

function matchesAny(message: string, patterns: readonly RegExp[]): boolean {
  return patterns.some((pattern) => pattern.test(message));
}
