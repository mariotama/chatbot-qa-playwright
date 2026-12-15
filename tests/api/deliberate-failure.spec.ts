import { expect, test } from '../support/fixtures.ts';

// Temporary, for AC8 of spec 002: proves that a failing test fails the workflow and that the
// report is still kept. This pull request is closed without merging.
test('fails on purpose to check the workflow', async ({ chatApi }) => {
  const result = await chatApi.send('How much is the trail mug?');

  expect(result.status, 'deliberate failure for AC8').toBe(418);
});
