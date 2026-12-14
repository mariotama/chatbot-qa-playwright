import type { ChatMode } from '../shared/api-contract.ts';

export interface AppConfig {
  mode: ChatMode;
  port: number;
  answerTimeLimitMs: number;
}

const DEFAULT_PORT = 3000;

const ANSWER_TIME_LIMIT_MS: Record<ChatMode, number> = {
  simulated: 2_000,
  live: 15_000,
};

export function readConfig(env: NodeJS.ProcessEnv): AppConfig {
  const mode = readMode(env['CHAT_PROVIDER']);
  return {
    mode,
    port: readPort(env['PORT']),
    answerTimeLimitMs: ANSWER_TIME_LIMIT_MS[mode],
  };
}

function readMode(value = 'simulated'): ChatMode {
  if (value === 'live') {
    throw new Error('CHAT_PROVIDER=live is not available yet. Use "simulated".');
  }
  if (value !== 'simulated') {
    throw new Error(`CHAT_PROVIDER has an unknown value, "${value}". Use "simulated".`);
  }
  return value;
}

function readPort(value = String(DEFAULT_PORT)): number {
  const port = Number(value);
  if (!/^\d+$/.test(value) || port < 1 || port > 65_535) {
    throw new Error(`PORT must be a number from 1 to 65535, but it is "${value}".`);
  }
  return port;
}
