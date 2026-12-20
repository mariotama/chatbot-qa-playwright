import { expect, test } from '@playwright/test';
import { simulatedServerEnv } from '../../scripts/local-server.ts';

// The environment of the server that scripts start (spec 011, part 7). Hand-written variables, so no
// real key is ever needed: the check is that a key in the terminal never reaches the server.

const terminal = {
  PATH: '/usr/bin',
  GEMINI_API_KEY: 'a-key-from-the-terminal',
  GEMINI_MODEL: 'some-model',
  CHAT_PROVIDER: 'live',
  PORT: '9999',
};

test('starts the server in simulated mode on the given port', () => {
  const env = simulatedServerEnv(3300, terminal);

  expect(env['CHAT_PROVIDER']).toBe('simulated');
  expect(env['PORT']).toBe('3300');
});

test('never passes the API key to the server', () => {
  const env = simulatedServerEnv(3300, terminal);

  expect(env).not.toHaveProperty('GEMINI_API_KEY');
});

test('keeps every other variable as it is', () => {
  const env = simulatedServerEnv(3300, terminal);

  expect(env).toEqual({ PATH: '/usr/bin', GEMINI_MODEL: 'some-model', CHAT_PROVIDER: 'simulated', PORT: '3300' });
  expect(terminal).toHaveProperty('GEMINI_API_KEY', 'a-key-from-the-terminal');
});
