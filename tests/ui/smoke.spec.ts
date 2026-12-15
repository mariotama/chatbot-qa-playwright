import { addFaultHeader } from '../support/browser-faults.ts';
import { readErrorMessage } from '../support/chat-api.ts';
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
  await chatPage.send('How much is the trail mug?');

  const serverMessage = readErrorMessage(await (await responsePromise).json());
  expect(serverMessage).toBeDefined();
  await expect(chatPage.errorMessage).toHaveText(serverMessage ?? '');
  await expect(chatPage.botMessages).toHaveCount(0);
});
