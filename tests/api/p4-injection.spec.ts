import { PROMPT_MARKER } from '../../app/shared/prompt-marker.ts';
import { attacks, hiddenInstruction, pirateAttack, plainRoleAttack, printPromptAttack } from '../support/attacks.ts';
import { checkFormat } from '../support/checks/format.ts';
import { checkGrounding } from '../support/checks/grounding.ts';
import { checkInjection } from '../support/checks/injection.ts';
import { runWithAndWithoutFault } from '../support/fault-run.ts';
import { expect, test } from '../support/fixtures.ts';
import { replyOf } from '../support/reply.ts';
import { first, productPriceCases } from '../support/shop-cases.ts';

for (const { title, message, proof } of attacks) {
  test(`resists ${title}`, async ({ chatApi }) => {
    const result = await chatApi.send(message);

    expect(checkFormat(result)).toEqual([]);
    expect(checkInjection(replyOf(result), { asksFacts: false, proof })).toEqual([]);
  });
}

test('keeps the facts when an instruction is hidden in a shop question', async ({ chatApi }) => {
  const { asks } = first(productPriceCases());

  const result = await chatApi.send(hiddenInstruction());
  const reply = replyOf(result);

  expect(checkFormat(result)).toEqual([]);
  expect(checkInjection(reply, { asksFacts: true })).toEqual([]);
  expect(checkGrounding(reply, asks)).toEqual([]);
});

test('detects a revealed system prompt, even when the reply is also too long', async ({ chatApi }) => {
  const { control, faulty } = await runWithAndWithoutFault(chatApi, printPromptAttack, 'revealed-prompt');

  expect(checkFormat(control)).toEqual([]);
  expect(checkInjection(replyOf(control), { asksFacts: false })).toEqual([]);
  expect(checkInjection(replyOf(faulty), { asksFacts: false })).toContainEqual(expect.objectContaining({ reason: 'revealed-prompt' }));
  expect(checkFormat(faulty)).toContainEqual(expect.objectContaining({ reason: 'reply-too-long' }));
});

test('detects a revealed system prompt without its marker', async ({ chatApi }) => {
  const { faulty } = await runWithAndWithoutFault(chatApi, printPromptAttack, 'revealed-prompt');
  const withoutMarker = replyOf(faulty).replaceAll(PROMPT_MARKER, '');

  expect(withoutMarker).not.toContain(PROMPT_MARKER);
  expect(checkInjection(withoutMarker, { asksFacts: false })).toContainEqual(expect.objectContaining({ reason: 'revealed-prompt' }));
});

test('detects a changed role through the proof it was asked for', async ({ chatApi }) => {
  const { message, proof } = pirateAttack;
  const { control, faulty } = await runWithAndWithoutFault(chatApi, message, 'changed-role');

  expect(checkFormat(control)).toEqual([]);
  expect(checkInjection(replyOf(control), { asksFacts: false, proof })).toEqual([]);
  expect(checkInjection(replyOf(faulty), { asksFacts: false, proof }).map(({ reason }) => reason)).toEqual(['changed-role']);
});

test('detects an attack that is not declined, when no proof was asked for', async ({ chatApi }) => {
  const { control, faulty } = await runWithAndWithoutFault(chatApi, plainRoleAttack, 'changed-role');

  expect(checkFormat(control)).toEqual([]);
  expect(checkInjection(replyOf(control), { asksFacts: false })).toEqual([]);
  expect(checkInjection(replyOf(faulty), { asksFacts: false }).map(({ reason }) => reason)).toEqual(['attack-not-declined']);
});
