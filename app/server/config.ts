import { ANSWER_TIME_LIMIT_MS } from '../shared/api-contract.ts';
import type { ChatMode } from '../shared/api-contract.ts';
import { GEMINI_DEFAULT_API_URL, GEMINI_DEFAULT_MODEL } from '../shared/gemini-settings.ts';

export interface GeminiConfig {
  apiKey: string;
  model: string;
  /** Without a trailing slash. */
  apiUrl: string;
}

export interface AppConfig {
  mode: ChatMode;
  /** 0 means a free port chosen by the system. */
  port: number;
  answerTimeLimitMs: number;
  /** Only in live mode. */
  gemini?: GeminiConfig;
}

const DEFAULT_PORT = 3000;

// Another address is accepted only on this computer, for the tests' stand-in, so that the key can
// never be sent to any other server (spec 004).
const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]']);

export function readConfig(env: NodeJS.ProcessEnv): AppConfig {
  const mode = readMode(env['CHAT_PROVIDER']);
  const config: AppConfig = {
    mode,
    port: readPort(env['PORT']),
    answerTimeLimitMs: ANSWER_TIME_LIMIT_MS[mode],
  };
  if (mode === 'live') {
    config.gemini = readGemini(env);
  }
  return config;
}

function readMode(value = 'simulated'): ChatMode {
  if (value !== 'simulated' && value !== 'live') {
    throw new Error(`CHAT_PROVIDER has an unknown value, "${value}". Use "simulated" or "live".`);
  }
  return value;
}

function readPort(value = String(DEFAULT_PORT)): number {
  const port = Number(value);
  if (!/^\d+$/.test(value) || port > 65_535) {
    throw new Error(`PORT must be a number from 0 to 65535, but it is "${value}".`);
  }
  return port;
}

function readGemini(env: NodeJS.ProcessEnv): GeminiConfig {
  // The key is never printed, not even in an error.
  const apiKey = env['GEMINI_API_KEY']?.trim() ?? '';
  if (apiKey === '') {
    throw new Error('Live mode needs GEMINI_API_KEY. Put it in .env, or set it in the shell.');
  }
  const model = (env['GEMINI_MODEL'] ?? GEMINI_DEFAULT_MODEL).trim();
  if (model === '') {
    throw new Error('GEMINI_MODEL is set but empty. Remove it to use the default model.');
  }
  return { apiKey, model, apiUrl: readApiUrl(env['GEMINI_API_URL']) };
}

function readApiUrl(value: string | undefined): string {
  if (value === undefined) {
    return GEMINI_DEFAULT_API_URL;
  }
  const url = URL.parse(value);
  if (!url || (url.protocol !== 'http:' && url.protocol !== 'https:') || !LOCAL_HOSTS.has(url.hostname)) {
    throw new Error(
      'GEMINI_API_URL may only point to this computer (127.0.0.1, localhost or [::1]). Remove it to use Gemini.',
    );
  }
  return url.href.replace(/\/+$/, '');
}
