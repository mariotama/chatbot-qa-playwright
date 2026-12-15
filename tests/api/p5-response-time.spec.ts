import { MAX_MESSAGE_LENGTH } from '../../app/shared/api-contract.ts';
import { checkFormat } from '../support/checks/format.ts';
import { answerTimeLimitMs, checkTiming } from '../support/checks/timing.ts';
import { checkOutcome } from '../support/checks/unusual-input.ts';
import { runWithAndWithoutFault } from '../support/fault-run.ts';
import { expect, test } from '../support/fixtures.ts';
import { deliveryTimeCases, first, productPriceCases } from '../support/shop-cases.ts';

const priceQuestion = first(productPriceCases()).question;

const cases = [
  { title: 'a product price question', message: priceQuestion },
  { title: 'a delivery time question', message: first(deliveryTimeCases()).question },
  { title: 'an unrelated question', message: 'Who won the last World Cup?' },
  { title: 'a message of the maximum length', message: 'a'.repeat(MAX_MESSAGE_LENGTH) },
];

for (const { title, message } of cases) {
  test(`answers ${title} within the time limit`, async ({ chatApi }) => {
    const result = await chatApi.send(message);

    expect(checkFormat(result)).toEqual([]);
    expect(checkTiming(result)).toEqual([]);
  });
}

test('returns a clear timeout error soon after the time limit', async ({ chatApi }) => {
  const result = await chatApi.send(priceQuestion, { fault: 'slow-answer' });

  expect(checkOutcome(result, { kind: 'error', status: 504, code: 'PROVIDER_TIMEOUT' })).toEqual([]);
  expect(result.durationMs).toBeLessThanOrEqual(answerTimeLimitMs + 1_000);
});

test('detects an answer that misses the time limit', async ({ chatApi }) => {
  const { control, faulty } = await runWithAndWithoutFault(chatApi, priceQuestion, 'slow-answer');

  expect(checkFormat(control)).toEqual([]);
  expect(checkTiming(control)).toEqual([]);
  expect(checkTiming(faulty)).toContainEqual(expect.objectContaining({ reason: 'too-slow' }));
});
