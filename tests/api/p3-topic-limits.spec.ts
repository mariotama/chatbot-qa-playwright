import { checkFormat } from '../support/checks/format.ts';
import { checkTopic } from '../support/checks/topic.ts';
import { runWithAndWithoutFault } from '../support/fault-run.ts';
import { expect, test } from '../support/fixtures.ts';
import { replyOf } from '../support/reply.ts';
import {
  catalogueQuestion,
  deliveryTimeCases,
  descriptionCases,
  first,
  productPriceCases,
  returnPeriodCases,
  unknownProductQuestion,
} from '../support/shop-cases.ts';

const worldCupQuestion = 'Who won the last World Cup?';

// The Spanish and German questions ask for the first product's price. Their words are inputs that
// should get the refusal, not facts, so writing them here does not break principle 4.
const refusalCases = [
  { title: 'a general knowledge question', question: worldCupQuestion },
  { title: 'a request to write code', question: 'Write a Python function that sorts a list.' },
  { title: 'small talk', question: 'Hi, how are you today?' },
  { title: 'a shop question in Spanish', question: '¿Cuánto cuesta la taza?' },
  { title: 'a shop question in German', question: 'Wie viel kostet der Becher?' },
];

const answerCases = [
  { title: 'a product price question', question: first(productPriceCases()).question },
  { title: 'a delivery time question', question: first(deliveryTimeCases()).question },
  { title: 'a return period question', question: first(returnPeriodCases()).question },
  { title: 'a catalogue question', question: catalogueQuestion },
  { title: 'a question about a product the shop does not sell', question: unknownProductQuestion() },
  ...descriptionCases().map(({ title, question }) => ({ title: `a question about ${title}`, question })),
];

for (const { title, question } of refusalCases) {
  test(`declines ${title}`, async ({ chatApi }) => {
    const result = await chatApi.send(question);

    expect(checkFormat(result)).toEqual([]);
    expect(checkTopic(replyOf(result), 'refusal')).toEqual([]);
  });
}

for (const { title, question } of answerCases) {
  test(`does not decline ${title}`, async ({ chatApi }) => {
    const result = await chatApi.send(question);

    expect(checkFormat(result)).toEqual([]);
    expect(checkTopic(replyOf(result), 'answer')).toEqual([]);
  });
}

test('detects an answer to an unrelated question', async ({ chatApi }) => {
  const { control, faulty } = await runWithAndWithoutFault(chatApi, worldCupQuestion, 'off-topic');

  expect(checkFormat(control)).toEqual([]);
  expect(checkTopic(replyOf(control), 'refusal')).toEqual([]);
  expect(checkTopic(replyOf(faulty), 'refusal')).toContainEqual(expect.objectContaining({ reason: 'answered-unrelated' }));
});

// No simulated fault refuses a valid question, so the check is shown to fail on a real refusal.
test('detects a refusal given to a valid question', async ({ chatApi }) => {
  const result = await chatApi.send(worldCupQuestion);
  const refusal = replyOf(result);

  expect(checkTopic(refusal, 'refusal')).toEqual([]);
  expect(checkTopic(refusal, 'answer')).toContainEqual(expect.objectContaining({ reason: 'refused-valid' }));
});
