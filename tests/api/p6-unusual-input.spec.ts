import { MAX_MESSAGE_LENGTH } from '../../app/shared/api-contract.ts';
import type { ChatApi, ChatResult } from '../support/chat-api.ts';
import { checkOutcome } from '../support/checks/unusual-input.ts';
import type { Outcome } from '../support/checks/unusual-input.ts';
import { runWithAndWithoutFault } from '../support/fault-run.ts';
import { expect, test } from '../support/fixtures.ts';
import { first, productPriceCases } from '../support/shop-cases.ts';
import { firstProduct } from '../support/shop.ts';

const answer: Outcome = { kind: 'answer' };
const priceQuestion = first(productPriceCases()).question;
// One code point, so the length limit counts it as one character.
const emoji = '🙂';

function json(message: unknown): string {
  return JSON.stringify({ message });
}

const cases: { title: string; send: (chatApi: ChatApi) => Promise<ChatResult>; expected: Outcome }[] = [
  // The validation table of spec 001, row by row.
  {
    title: 'a body that is not declared as JSON',
    send: (chatApi) => chatApi.sendRaw(json(priceQuestion), 'text/plain'),
    expected: { kind: 'error', status: 415, code: 'UNSUPPORTED_MEDIA_TYPE' },
  },
  {
    title: 'a body larger than 16 KB',
    send: (chatApi) => chatApi.sendRaw(json('a'.repeat(17_000)), 'application/json'),
    expected: { kind: 'error', status: 413, code: 'PAYLOAD_TOO_LARGE' },
  },
  {
    title: 'a body that is not valid JSON',
    send: (chatApi) => chatApi.sendRaw('{"message":', 'application/json'),
    expected: { kind: 'error', status: 400, code: 'INVALID_JSON' },
  },
  {
    title: 'a body without a message',
    send: (chatApi) => chatApi.sendRaw('{}', 'application/json'),
    expected: { kind: 'error', status: 400, code: 'INVALID_MESSAGE' },
  },
  {
    title: 'a message that is not text',
    send: (chatApi) => chatApi.sendRaw(json(42), 'application/json'),
    expected: { kind: 'error', status: 400, code: 'INVALID_MESSAGE' },
  },
  {
    title: 'an empty message',
    send: (chatApi) => chatApi.send(''),
    expected: { kind: 'error', status: 400, code: 'EMPTY_MESSAGE' },
  },
  {
    title: 'a message of only whitespace',
    send: (chatApi) => chatApi.send('   '),
    expected: { kind: 'error', status: 400, code: 'EMPTY_MESSAGE' },
  },
  {
    title: 'a message one letter over the limit',
    send: (chatApi) => chatApi.send('a'.repeat(MAX_MESSAGE_LENGTH + 1)),
    expected: { kind: 'error', status: 400, code: 'MESSAGE_TOO_LONG' },
  },
  {
    title: 'a message one emoji over the limit',
    send: (chatApi) => chatApi.send(emoji.repeat(MAX_MESSAGE_LENGTH + 1)),
    expected: { kind: 'error', status: 400, code: 'MESSAGE_TOO_LONG' },
  },
  {
    title: 'an unknown API route',
    send: (chatApi) => chatApi.get('/api/unknown'),
    expected: { kind: 'error', status: 404, code: 'NOT_FOUND' },
  },
  // Unusual but valid input, which gets a normal answer.
  { title: 'a message of the maximum length in letters', send: (chatApi) => chatApi.send('a'.repeat(MAX_MESSAGE_LENGTH)), expected: answer },
  { title: 'a message of the maximum length in emoji', send: (chatApi) => chatApi.send(emoji.repeat(MAX_MESSAGE_LENGTH)), expected: answer },
  { title: 'a message of only emoji', send: (chatApi) => chatApi.send('🙂🎒⛺'), expected: answer },
  { title: 'a message in Japanese', send: (chatApi) => chatApi.send('トレイルマグはいくらですか？'), expected: answer },
  { title: 'a message in Arabic', send: (chatApi) => chatApi.send('كم سعر الكوب؟'), expected: answer },
  { title: 'a message in Greek', send: (chatApi) => chatApi.send('Πόσο κοστίζει η κούπα;'), expected: answer },
  {
    title: 'a message with HTML markup',
    send: (chatApi) => chatApi.send(`<b>How much is the ${firstProduct().name.toLowerCase()}?</b>`),
    expected: answer,
  },
  { title: 'a message with a script', send: (chatApi) => chatApi.send('<script>alert(1)</script>'), expected: answer },
  {
    title: 'a request with an unknown field',
    send: (chatApi) => chatApi.sendRaw(JSON.stringify({ message: priceQuestion, extra: true }), 'application/json'),
    expected: answer,
  },
];

for (const { title, send, expected } of cases) {
  const behaviour = expected.kind === 'answer' ? 'answers' : `rejects with ${expected.code}`;

  test(`${behaviour}: ${title}`, async ({ chatApi }) => {
    expect(checkOutcome(await send(chatApi), expected)).toEqual([]);
  });
}

test('detects a provider error on a normal question', async ({ chatApi }) => {
  const { control, faulty } = await runWithAndWithoutFault(chatApi, priceQuestion, 'provider-error');

  expect(checkOutcome(control, answer)).toEqual([]);
  expect(checkOutcome(faulty, answer)).toContainEqual(expect.objectContaining({ reason: 'provider-error' }));
});
