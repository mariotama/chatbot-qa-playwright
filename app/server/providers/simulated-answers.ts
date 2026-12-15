import type { ShopData } from '../shop-data.ts';
import type { Fact, Question } from './question-matcher.ts';

export function writeAnswer(question: Question, shop: ShopData): string {
  switch (question.topic) {
    case 'facts':
      return describeFacts(question.facts);
    case 'unknown-product':
      return `I cannot find that product. ${listProducts(shop)}`;
    case 'catalogue':
      return listProducts(shop);
    case 'description':
      return question.products.map(({ name, description }) => `The ${name.toLowerCase()}: ${description}`).join(' ');
    case 'other':
      return `I can only help in English, and only with questions about ${shop.shopName}'s products, shipping and returns.`;
  }
}

export function describeFacts(facts: readonly Fact[]): string {
  return facts.map(describeFact).join(' ');
}

function describeFact(fact: Fact): string {
  switch (fact.kind) {
    case 'product-price':
      return `The ${fact.item.name.toLowerCase()} costs ${formatPrice(fact.priceCents)}.`;
    case 'shipping-price':
      return `${fact.item.name} costs ${formatPrice(fact.priceCents)}.`;
    case 'delivery-time':
      return `${fact.item.name} takes ${fact.days.min} to ${fact.days.max} business days.`;
    case 'return-period':
      return `${fact.item.name} can be returned within ${fact.days} days.`;
  }
}

function listProducts(shop: ShopData): string {
  return `We sell these products: ${shop.products.map(({ name }) => name.toLowerCase()).join(', ')}.`;
}

function formatPrice(priceCents: number): string {
  return `€${(priceCents / 100).toFixed(2)}`;
}
