import { MAX_MESSAGE_LENGTH } from '../../app/shared/api-contract.ts';
import { addFaultHeader } from '../support/browser-faults.ts';
import { readErrorCode, readErrorMessage } from '../support/chat-api.ts';
import { failChatRequests, sendFromPage } from '../support/chat-network.ts';
import type { PageSendResult } from '../support/chat-network.ts';
import type { ChatPage } from '../support/chat-page.ts';
import { expect, test } from '../support/fixtures.ts';
import { first, productPriceCases } from '../support/shop-cases.ts';

// The error flows of the page table in spec 001, and the page half of P5 (spec 005).

const question = first(productPriceCases()).question;

/** The server's own message, read from the response the page received, never written here. */
function serverMessage(result: PageSendResult): string {
  const message = result.failed ? undefined : readErrorMessage(result.body);
  if (message === undefined) {
    throw new Error(`The page got no error message: ${JSON.stringify(result)}`);
  }
  return message;
}

/** What every error leaves on the page, so the user can try again (spec 001). */
async function expectErrorState(chatPage: ChatPage, typed: string, sent: string): Promise<void> {
  await expect(chatPage.loadingMessage).toBeHidden();
  await expect(chatPage.messageField).toHaveValue(typed);
  await expect(chatPage.userMessages).toHaveText([sent]);
  await expect(chatPage.botMessages).toHaveCount(0);
  await expect(chatPage.sendButton).toBeEnabled();
}

const serverErrors = [
  { title: 'a provider error', fault: 'provider-error', status: 502, code: 'PROVIDER_ERROR' },
  // The page half of P5: a timeout reaches the user as a clear error.
  { title: 'a timeout', fault: 'slow-answer', status: 504, code: 'PROVIDER_TIMEOUT' },
] as const;

for (const { title, fault, status, code } of serverErrors) {
  test(`shows the server's message after ${title}`, async ({ page, chatPage }) => {
    await addFaultHeader(page, fault);
    await chatPage.open();
    const result = await sendFromPage(page, chatPage, question);

    expect(result).toMatchObject({ failed: false, status });
    expect(result.failed ? undefined : readErrorCode(result.body)).toBe(code);
    await expect(chatPage.errorMessage).toHaveText(serverMessage(result));
    await expectErrorState(chatPage, question, result.message);
  });
}

test('shows an error when the server cannot be reached', async ({ page, chatPage }) => {
  await failChatRequests(page);
  await chatPage.open();
  const result = await sendFromPage(page, chatPage, question);

  expect(result.failed).toBe(true);
  // The page's own text is not part of the contract, so only its presence is checked.
  await expect(chatPage.errorMessage).toBeVisible();
  await expect(chatPage.errorMessage).toHaveText(/\S/);
  await expectErrorState(chatPage, question, result.message);
});

test("shows the server's message for a message that is too long", async ({ page, chatPage }) => {
  const tooLong = 'a'.repeat(MAX_MESSAGE_LENGTH + 1);
  await chatPage.open();
  const result = await sendFromPage(page, chatPage, tooLong);

  expect(result).toMatchObject({ failed: false, status: 400 });
  expect(result.failed ? undefined : readErrorCode(result.body)).toBe('MESSAGE_TOO_LONG');
  await expect(chatPage.errorMessage).toHaveText(serverMessage(result));
  // The page does not cut the message: all of it stays in the field.
  await expectErrorState(chatPage, tooLong, tooLong);
});

test('clears the error and shows the answer when the user sends again', async ({ page, chatPage }) => {
  await addFaultHeader(page, 'provider-error');
  await chatPage.open();
  const failed = await sendFromPage(page, chatPage, question);
  await expect(chatPage.errorMessage).toHaveText(serverMessage(failed));

  await page.unroute('**/api/chat');
  const retried = await sendFromPage(page, chatPage, question);

  expect(retried).toMatchObject({ failed: false, status: 200 });
  await expect(chatPage.errorMessage).toBeHidden();
  await expect(chatPage.botMessages).toHaveCount(1);
  // The page keeps the first message after the error, so the retry adds it again (decision of 2026-12-15).
  await expect(chatPage.userMessages).toHaveText([question, question]);
});
