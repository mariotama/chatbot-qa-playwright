import { expect, test } from '@playwright/test';
import type { TestInfo } from '@playwright/test';
import { runMode } from './run-mode.ts';

function readField(body: unknown, field: string): unknown {
  return typeof body === 'object' && body !== null ? new Map(Object.entries(body)).get(field) : undefined;
}

/** The model the server reports in live mode, as an annotation, or nothing in simulated mode. */
function modelAnnotation(body: unknown): TestInfo['annotations'] {
  const model = readField(body, 'model');
  return typeof model === 'string' ? [{ type: 'model', description: model }] : [];
}

// Runs before every other project, so a run never tests the wrong mode by mistake.
test(`the application runs in ${runMode} mode`, async ({ request }) => {
  const response = await request.get('/api/health');
  expect(response.ok(), 'the health endpoint should answer').toBe(true);

  const body: unknown = await response.json();
  expect(
    readField(body, 'mode'),
    `This run expects the ${runMode} provider, but the health endpoint returned ${JSON.stringify(body)}.`,
  ).toBe(runMode);

  // The repeated reporter names the model the server really used, not the one the run asked for.
  test.info().annotations.push(...modelAnnotation(body));
});
