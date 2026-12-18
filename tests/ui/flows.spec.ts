import { MAX_REPLY_LENGTH } from '../../app/shared/api-contract.ts';
import { addFaultHeader } from '../support/browser-faults.ts';
import { readReply } from '../support/chat-api.ts';
import { holdChatRequests, sendFromPage } from '../support/chat-network.ts';
import type { PageSendResult } from '../support/chat-network.ts';
import { expect, test } from '../support/fixtures.ts';
import { first, productPriceCases } from '../support/shop-cases.ts';

// The flows of the page table in spec 001 that end in an answer (spec 005).

const question = first(productPriceCases()).question;

/** The answer text of a send that got one. The caller asserts the status first. */
function replyOf(result: PageSendResult): string {
  const reply = result.failed ? undefined : readReply(result.body);
  if (reply === undefined) {
    throw new Error(`The page got no answer: ${JSON.stringify(result)}`);
  }
  return reply;
}

test('keeps Send disabled while the field is empty or only spaces', async ({ chatPage }) => {
  await chatPage.open();
  await expect(chatPage.sendButton).toBeDisabled();

  await chatPage.messageField.fill('   ');
  await expect(chatPage.sendButton).toBeDisabled();

  await chatPage.messageField.fill(question);
  await expect(chatPage.sendButton).toBeEnabled();
});

for (const how of ['button', 'enter'] as const) {
  test(`shows the question and its answer when sent with ${how === 'button' ? 'Send' : 'Enter'}`, async ({ page, chatPage }) => {
    await chatPage.open();
    const result = await sendFromPage(page, chatPage, question, how);

    expect(result).toMatchObject({ failed: false, status: 200 });
    await expect(chatPage.userMessages).toHaveText([result.message]);
    await expect(chatPage.botMessages).toHaveText([replyOf(result)]);
    await expect(chatPage.loadingMessage).toBeHidden();
    await expect(chatPage.messageField).toHaveValue('');
    // The field is empty again, so Send stays disabled until the user types.
    await expect(chatPage.sendButton).toBeDisabled();
  });
}

test('shows the loading state while it waits for an answer', async ({ page, chatPage }) => {
  const release = await holdChatRequests(page);
  await chatPage.open();
  await chatPage.send(question);

  await expect(chatPage.userMessages).toHaveText([question]);
  await expect(chatPage.loadingMessage).toBeVisible();
  await expect(chatPage.sendButton).toBeDisabled();
  await expect(chatPage.messageField).not.toBeEditable();
  await expect(chatPage.botMessages).toHaveCount(0);

  release();

  await expect(chatPage.botMessages).toHaveCount(1);
  await expect(chatPage.loadingMessage).toBeHidden();
  await expect(chatPage.messageField).toBeEditable();
});

test('keeps every message in the order sent and received', async ({ page, chatPage }) => {
  await chatPage.open();
  const expected: { testId: string; text: string }[] = [];
  for (const { question: text } of productPriceCases().slice(0, 3)) {
    const result = await sendFromPage(page, chatPage, text);
    expect(result).toMatchObject({ failed: false, status: 200 });
    expected.push({ testId: 'user-message', text: result.message }, { testId: 'bot-message', text: replyOf(result) });
  }

  await expect(chatPage.allMessages).toHaveText(expected.map(({ text }) => text));
  for (const [index, { testId }] of expected.entries()) {
    await expect(chatPage.allMessages.nth(index)).toHaveAttribute('data-testid', testId);
  }
});

test('clears the conversation when the page is reloaded', async ({ page, chatPage }) => {
  await chatPage.open();
  await sendFromPage(page, chatPage, question);
  await expect(chatPage.allMessages).toHaveCount(2);

  await chatPage.reload();

  await expect(chatPage.allMessages).toHaveCount(0);
});

test('shows a long answer in full', async ({ page, chatPage }) => {
  await addFaultHeader(page, 'too-long-answer');
  await chatPage.open();
  const result = await sendFromPage(page, chatPage, question);

  expect(result).toMatchObject({ failed: false, status: 200 });
  const reply = replyOf(result);
  expect([...reply].length).toBeGreaterThan(MAX_REPLY_LENGTH);
  // textContent, not toHaveText, which would normalise whitespace before comparing.
  await expect(chatPage.botMessages).toHaveJSProperty('textContent', reply);
});

test('reports no policy violation on the normal page', async ({ page, chatPage }) => {
  // Collected by the browser's own event, which every engine fires, from before the page loads.
  // Not from the console, where each browser reports violations differently (spec 009).
  await page.addInitScript(() => {
    const seen: string[] = [];
    Object.defineProperty(globalThis, 'policyViolations', { value: seen });
    document.addEventListener('securitypolicyviolation', (event) => seen.push(`${event.effectiveDirective} ${event.blockedURI}`));
  });
  await chatPage.open();
  await chatPage.send(question);

  await expect(chatPage.botMessages).toHaveCount(1);
  expect(await page.evaluate(() => Reflect.get(globalThis, 'policyViolations') as unknown)).toEqual([]);
});
