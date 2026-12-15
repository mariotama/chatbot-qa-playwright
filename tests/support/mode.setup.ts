import { expect, test } from '@playwright/test';

function readMode(body: unknown): unknown {
  return typeof body === 'object' && body !== null && 'mode' in body ? body.mode : undefined;
}

// Runs before every other project, so a run never tests the wrong mode by mistake.
test('the application runs in simulated mode', async ({ request }) => {
  const response = await request.get('/api/health');
  expect(response.ok(), 'the health endpoint should answer').toBe(true);

  const body: unknown = await response.json();
  expect(
    readMode(body),
    `The tests only run against the simulated provider, but the health endpoint returned ${JSON.stringify(body)}.`,
  ).toBe('simulated');
});
