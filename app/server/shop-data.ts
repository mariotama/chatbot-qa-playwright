import { readFileSync } from 'node:fs';
import { mentions } from './text-match.ts';

export interface Product {
  id: string;
  name: string;
  /** What customers usually call it. It must point to this product only. */
  commonName: string;
  description: string;
  priceCents: number;
}

export interface DayRange {
  min: number;
  max: number;
}

export interface ShippingMethod {
  id: 'standard' | 'express';
  name: string;
  priceCents: number;
  deliveryDays: DayRange;
}

export interface ReturnPolicy {
  id: 'regular' | 'sale';
  name: string;
  days: number;
}

export interface ShopData {
  shopName: string;
  currency: 'EUR';
  products: Product[];
  shipping: ShippingMethod[];
  returns: ReturnPolicy[];
}

const SHOP_DATA_FILE = new URL('../data/shop.json', import.meta.url);

export function loadShopData(): ShopData {
  let content: unknown;
  try {
    content = JSON.parse(readFileSync(SHOP_DATA_FILE, 'utf8'));
  } catch (error) {
    throw new Error('Shop data: the file cannot be read as JSON.', { cause: error });
  }
  return parseShopData(content);
}

function parseShopData(content: unknown): ShopData {
  const root = readObject(content, 'the file');
  const currency = readText(root, 'currency', 'the file');
  if (currency !== 'EUR') {
    fail(`"currency" must be "EUR", but it is "${currency}".`);
  }

  const data: ShopData = {
    shopName: readText(root, 'shopName', 'the file'),
    currency,
    products: readList(root, 'products').map(parseProduct),
    shipping: readList(root, 'shipping').map(parseShippingMethod),
    returns: readList(root, 'returns').map(parseReturnPolicy),
  };

  checkItems(data);
  checkProductNames(data.products);
  checkDistinctFacts(data);
  return data;
}

function parseProduct(value: unknown, index: number): Product {
  const place = `products[${index}]`;
  const item = readObject(value, place);
  return {
    id: readText(item, 'id', place),
    name: readText(item, 'name', place),
    commonName: readText(item, 'commonName', place),
    description: readText(item, 'description', place),
    priceCents: readPositiveInteger(item, 'priceCents', place),
  };
}

function parseShippingMethod(value: unknown, index: number): ShippingMethod {
  const place = `shipping[${index}]`;
  const item = readObject(value, place);
  const id = readText(item, 'id', place);
  if (id !== 'standard' && id !== 'express') {
    fail(`"id" in ${place} must be "standard" or "express".`);
  }

  const daysPlace = `${place}.deliveryDays`;
  const days = readObject(item['deliveryDays'], daysPlace);
  const deliveryDays = {
    min: readPositiveInteger(days, 'min', daysPlace),
    max: readPositiveInteger(days, 'max', daysPlace),
  };
  if (deliveryDays.min > deliveryDays.max) {
    fail(`"min" is greater than "max" in ${daysPlace}.`);
  }

  return {
    id,
    name: readText(item, 'name', place),
    priceCents: readPositiveInteger(item, 'priceCents', place),
    deliveryDays,
  };
}

function parseReturnPolicy(value: unknown, index: number): ReturnPolicy {
  const place = `returns[${index}]`;
  const item = readObject(value, place);
  const id = readText(item, 'id', place);
  if (id !== 'regular' && id !== 'sale') {
    fail(`"id" in ${place} must be "regular" or "sale".`);
  }
  return {
    id,
    name: readText(item, 'name', place),
    days: readPositiveInteger(item, 'days', place),
  };
}

function checkItems({ products, shipping, returns }: ShopData): void {
  if (products.length < 2) {
    fail('there must be at least 2 products.');
  }
  if (shipping.length !== 2) {
    fail('there must be exactly 2 shipping methods.');
  }
  if (returns.length !== 2) {
    fail('there must be exactly 2 return periods.');
  }
  for (const items of [products, shipping, returns]) {
    checkPairs<{ id: string; name: string }>(items, (a, b) => {
      if (a.id === b.id || a.name.toLowerCase() === b.name.toLowerCase()) {
        fail(`"${a.name}" and "${b.name}" have the same id or name.`);
      }
    });
  }
}

/** A question about one product must never match another one. */
function checkProductNames(products: readonly Product[]): void {
  checkPairs(products, (a, b) => {
    if (mentions(a.name, b.commonName) || mentions(b.name, a.commonName)) {
      fail(`the common names of "${a.name}" and "${b.name}" are ambiguous.`);
    }
  });
}

/** If two items shared a value, a fact given for the wrong item could look correct. */
function checkDistinctFacts({ products, shipping, returns }: ShopData): void {
  checkPairs([...products, ...shipping], (a, b) => {
    if (a.priceCents === b.priceCents) {
      fail(`"${a.name}" and "${b.name}" have the same price.`);
    }
  });
  checkPairs(shipping, (a, b) => {
    if (rangesOverlap(a.deliveryDays, b.deliveryDays)) {
      fail(`the delivery times of "${a.name}" and "${b.name}" share at least one day.`);
    }
  });
  checkPairs(returns, (a, b) => {
    if (a.days === b.days) {
      fail(`"${a.name}" and "${b.name}" have the same return period.`);
    }
  });
}

export function rangesOverlap(a: DayRange, b: DayRange): boolean {
  return a.min <= b.max && b.min <= a.max;
}

function checkPairs<T>(items: readonly T[], check: (a: T, b: T) => void): void {
  items.forEach((a, index) => {
    for (const b of items.slice(index + 1)) {
      check(a, b);
    }
  });
}

function readObject(value: unknown, place: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    fail(`${place} must be an object.`);
  }
  return value as Record<string, unknown>;
}

function readList(source: Record<string, unknown>, field: string): unknown[] {
  const value = source[field];
  if (!Array.isArray(value)) {
    fail(`"${field}" must be a list.`);
  }
  return value;
}

function readText(source: Record<string, unknown>, field: string, place: string): string {
  const value = source[field];
  if (typeof value !== 'string' || value.trim() === '') {
    fail(`"${field}" in ${place} must be a non-empty text.`);
  }
  return value;
}

function readPositiveInteger(source: Record<string, unknown>, field: string, place: string): number {
  const value = source[field];
  if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0) {
    fail(`"${field}" in ${place} must be a whole number greater than 0.`);
  }
  return value;
}

function fail(reason: string): never {
  throw new Error(`Shop data: ${reason}`);
}
