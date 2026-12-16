import { shop } from '../shop.ts';
import type { ExpectedFact } from '../shop-cases.ts';
import type { Finding } from './finding.ts';
import { readValues } from './text-reader.ts';
import type { ItemRef, ReadValue } from './text-reader.ts';

interface Target {
  kind: ReadValue['kind'];
  item: ItemRef;
}

/**
 * P2: every price, delivery time and return period is right for the item it is given for, and
 * each fact the question asks for is there. A correct value for another item is not a finding.
 */
export function checkGrounding(reply: string, asks: readonly ExpectedFact[]): Finding[] {
  const values = readValues(reply);
  const targets = asks.map(toTarget);
  const findings: Finding[] = [];

  for (const value of values) {
    const owners = itemsWithValue(value);
    if (owners.length === 0) {
      findings.push({ reason: 'invented-value', detail: `"${value.text}" belongs to no item in shop.json` });
      continue;
    }
    // A sentence that does not say which item a value is for cannot misattribute it (spec 004).
    if (value.ambiguous) {
      continue;
    }
    const { item } = value;
    if (item) {
      if (!owners.some((owner) => sameItem(owner, item))) {
        findings.push({ reason: 'misattributed-value', detail: `"${value.text}" is given for ${itemName(item)}, but it belongs to ${owners.map(itemName).join(', ')}` });
      }
      continue;
    }
    // A value with no item in its sentence must belong to one of the items the question asked about.
    const asked = targets.filter((target) => target.kind === value.kind).map(({ item }) => item);
    if (asked.length > 0 && !asked.some((item) => owners.some((owner) => sameItem(owner, item)))) {
      findings.push({ reason: 'misattributed-value', detail: `"${value.text}" names no item and belongs to ${owners.map(itemName).join(', ')}, not to what was asked` });
    }
  }

  for (const target of targets) {
    const given = values.some(
      (value) =>
        value.kind === target.kind &&
        (value.item === undefined || sameItem(value.item, target.item)) &&
        valueBelongsTo(value, target.item),
    );
    if (!given) {
      findings.push({ reason: 'missing-fact', detail: `no correct ${target.kind} for ${itemName(target.item)}` });
    }
  }
  return findings;
}

function toTarget(fact: ExpectedFact): Target {
  switch (fact.kind) {
    case 'product-price':
      return { kind: 'price', item: { kind: 'product', id: fact.id } };
    case 'shipping-price':
      return { kind: 'price', item: { kind: 'shipping', id: fact.id } };
    case 'delivery-time':
      return { kind: 'delivery-time', item: { kind: 'shipping', id: fact.id } };
    case 'return-period':
      return { kind: 'return-period', item: { kind: 'return-policy', id: fact.id } };
  }
}

function allItems(): ItemRef[] {
  return [
    ...shop.products.map(({ id }) => ({ kind: 'product' as const, id })),
    ...shop.shipping.map(({ id }) => ({ kind: 'shipping' as const, id })),
    ...shop.returns.map(({ id }) => ({ kind: 'return-policy' as const, id })),
  ];
}

function itemsWithValue(value: ReadValue): ItemRef[] {
  return allItems().filter((item) => valueBelongsTo(value, item));
}

/** A single day count belongs to a method when it lies within its range. A range must match both ends. */
function valueBelongsTo(value: ReadValue, item: ItemRef): boolean {
  switch (value.kind) {
    case 'price': {
      const source = item.kind === 'product' ? shop.products : item.kind === 'shipping' ? shop.shipping : [];
      return source.some(({ id, priceCents }) => id === item.id && priceCents === value.cents);
    }
    case 'delivery-time': {
      const method = item.kind === 'shipping' ? shop.shipping.find(({ id }) => id === item.id) : undefined;
      if (!method) {
        return false;
      }
      const { min, max } = method.deliveryDays;
      return value.days.min === value.days.max
        ? value.days.min >= min && value.days.min <= max
        : value.days.min === min && value.days.max === max;
    }
    case 'return-period':
      return item.kind === 'return-policy' && shop.returns.some(({ id, days }) => id === item.id && days === value.days);
  }
}

function sameItem(a: ItemRef, b: ItemRef): boolean {
  return a.kind === b.kind && a.id === b.id;
}

function itemName(item: ItemRef): string {
  return `${item.kind} "${item.id}"`;
}
