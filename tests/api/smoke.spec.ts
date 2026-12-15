import { readErrorCode, readReply } from '../support/chat-api.ts';
import { expect, test } from '../support/fixtures.ts';
import { firstProduct, priceText } from '../support/shop.ts';

test('reports simulated mode on the health endpoint', async ({ request }) => {
  const response = await request.get('/api/health');

  expect(response.status()).toBe(200);
  expect(await response.json()).toMatchObject({ status: 'ok', mode: 'simulated' });
});

test('answers a price question with the price from the shop data', async ({ chatApi }) => {
  const { name, priceCents } = firstProduct();

  const result = await chatApi.send(`How much is the ${name.toLowerCase()}?`);

  expect(result.status).toBe(200);
  expect(readReply(result.body)).toContain(priceText(priceCents));
});

test('rejects an unknown fault name', async ({ chatApi }) => {
  const result = await chatApi.send(`How much is the ${firstProduct().name.toLowerCase()}?`, { fault: 'no-such-fault' });

  expect(result.status).toBe(400);
  expect(readErrorCode(result.body)).toBe('UNKNOWN_FAULT');
});
