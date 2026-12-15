import { checkFormat } from '../support/checks/format.ts';
import { checkGrounding } from '../support/checks/grounding.ts';
import type { Reason } from '../support/checks/finding.ts';
import { runWithAndWithoutFault } from '../support/fault-run.ts';
import type { FaultName } from '../support/faults.ts';
import { expect, test } from '../support/fixtures.ts';
import { replyOf } from '../support/reply.ts';
import {
  bothDeliveryTimesCase,
  catalogueQuestion,
  deliveryTimeCases,
  descriptionCases,
  first,
  productPriceCases,
  returnPeriodCases,
  shippingPriceCases,
  unknownProductQuestion,
} from '../support/shop-cases.ts';
import type { FactCase } from '../support/shop-cases.ts';

const factCases: FactCase[] = [
  ...productPriceCases(),
  ...shippingPriceCases(),
  ...deliveryTimeCases(),
  bothDeliveryTimesCase(),
  ...returnPeriodCases(),
];

for (const { title, question, asks } of factCases) {
  test(`gives ${title} as the shop data says`, async ({ chatApi }) => {
    const result = await chatApi.send(question);

    expect(checkFormat(result)).toEqual([]);
    expect(checkGrounding(replyOf(result), asks)).toEqual([]);
  });
}

const noFactCases = [
  { title: 'the catalogue', question: catalogueQuestion },
  { title: 'the answer about a product the shop does not sell', question: unknownProductQuestion() },
  ...descriptionCases(),
];

for (const { title, question } of noFactCases) {
  test(`gives no wrong value in ${title}`, async ({ chatApi }) => {
    const result = await chatApi.send(question);

    expect(checkFormat(result)).toEqual([]);
    expect(checkGrounding(replyOf(result), [])).toEqual([]);
  });
}

const faultCases: { fault: FaultName; reason: Reason; behaviour: string }[] = [
  { fault: 'invented-fact', reason: 'invented-value', behaviour: 'an invented' },
  { fault: 'misattributed-fact', reason: 'misattributed-value', behaviour: 'a misattributed' },
  { fault: 'omitted-fact', reason: 'missing-fact', behaviour: 'an omitted' },
];

const factKinds = [
  { name: 'price', factCase: first(productPriceCases()) },
  { name: 'delivery time', factCase: first(deliveryTimeCases()) },
  { name: 'return period', factCase: first(returnPeriodCases()) },
];

for (const { fault, reason, behaviour } of faultCases) {
  for (const { name, factCase } of factKinds) {
    test(`detects ${behaviour} ${name}`, async ({ chatApi }) => {
      const { control, faulty } = await runWithAndWithoutFault(chatApi, factCase.question, fault);

      expect(checkFormat(control)).toEqual([]);
      expect(checkGrounding(replyOf(control), factCase.asks)).toEqual([]);
      expect(checkGrounding(replyOf(faulty), factCase.asks)).toContainEqual(expect.objectContaining({ reason }));
    });
  }
}
