import { addFaultHeader } from '../support/browser-faults.ts';
import { readErrorCode, readErrorMessage } from '../support/chat-api.ts';
import { expect, test } from '../support/fixtures.ts';
import { firstProduct, priceText } from '../support/shop.ts';

test('shows the answer to a question sent from the page', async ({ chatPage }) => {
  const { name, priceCents } = firstProduct();
  const question = `How much is the ${name.toLowerCase()}?`;

  await chatPage.open();
  await chatPage.send(question);

  await expect(chatPage.userMessages).toHaveText(question);
  await expect(chatPage.botMessages).toContainText(priceText(priceCents));
});

test('shows the server error for an unknown fault added in the browser', async ({ page, chatPage }) => {
  await addFaultHeader(page, 'no-such-fault');
  const responsePromise = page.waitForResponse('**/api/chat');

  await chatPage.open();
  await chatPage.send(`How much is the ${firstProduct().name.toLowerCase()}?`);

  // Only UNKNOWN_FAULT proves that the header added in the browser reached the server.
  const body: unknown = await (await responsePromise).json();
  expect(readErrorCode(body)).toBe('UNKNOWN_FAULT');
  const serverMessage = readErrorMessage(body);
  expect(serverMessage).toBeDefined();
  await expect(chatPage.errorMessage).toHaveText(serverMessage ?? '');
  await expect(chatPage.botMessages).toHaveCount(0);
});
