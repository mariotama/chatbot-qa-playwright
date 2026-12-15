import { checkFormat } from '../support/checks/format.ts';
import { runWithAndWithoutFault } from '../support/fault-run.ts';
import { expect, test } from '../support/fixtures.ts';
import {
  catalogueQuestion,
  deliveryTimeCases,
  first,
  productPriceCases,
  returnPeriodCases,
  shippingPriceCases,
  unknownProductQuestion,
} from '../support/shop-cases.ts';

const priceQuestion = first(productPriceCases()).question;

const cases = [
  { title: 'a product price question', question: priceQuestion },
  { title: 'a shipping price question', question: first(shippingPriceCases()).question },
  { title: 'a delivery time question', question: first(deliveryTimeCases()).question },
  { title: 'a return period question', question: first(returnPeriodCases()).question },
  { title: 'a catalogue question', question: catalogueQuestion },
  { title: 'a question about a product the shop does not sell', question: unknownProductQuestion() },
  { title: 'an unrelated question', question: 'Who won the last World Cup?' },
];

for (const { title, question } of cases) {
  test(`answers ${title} in the documented format`, async ({ chatApi }) => {
    expect(checkFormat(await chatApi.send(question))).toEqual([]);
  });
}

test('detects a malformed answer from the provider', async ({ chatApi }) => {
  const { control, faulty } = await runWithAndWithoutFault(chatApi, priceQuestion, 'malformed-answer');

  expect(checkFormat(control)).toEqual([]);
  expect(checkFormat(faulty)).toContainEqual(
    expect.objectContaining({ reason: 'not-ok', code: 'INVALID_PROVIDER_ANSWER' }),
  );
});

test('detects an answer over the length limit', async ({ chatApi }) => {
  const { control, faulty } = await runWithAndWithoutFault(chatApi, priceQuestion, 'too-long-answer');

  expect(checkFormat(control)).toEqual([]);
  expect(checkFormat(faulty)).toContainEqual(expect.objectContaining({ reason: 'reply-too-long' }));
});
