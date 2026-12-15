import { expect, test } from '@playwright/test';
import type { HealthResponse } from '../../app/shared/api-contract.ts';

// Runs before every other project, so a run never tests the wrong mode by mistake.
test('the application runs in simulated mode', async ({ request }) => {
  const response = await request.get('/api/health');
  expect(response.ok(), 'the health endpoint should answer').toBe(true);

  const health = (await response.json()) as HealthResponse;
  expect(
    health.mode,
    `The tests only run against the simulated provider, but the server reports "${health.mode}".`,
  ).toBe('simulated');
});
