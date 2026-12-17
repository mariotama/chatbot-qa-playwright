// The load test of spec 007: 10 virtual users for 1 minute against POST /api/chat, in simulated mode.
// k6 runs this file. Run it through `npm run test:load`, which starts the server and sets BASE_URL.
import { check } from 'k6';
import http from 'k6/http';
import { Rate } from 'k6/metrics';
import type { Options } from 'k6/options';
import { LOAD_QUESTIONS } from './questions.ts';
import { judgeResponse, readLoadFault } from './judge-response.ts';
import type { LoadReason } from './judge-response.ts';

const REASONS: readonly LoadReason[] = ['no-answer', 'not-ok', 'invalid-body', 'empty-reply', 'reply-too-long', 'wrong-mode'];

// Only the server the runner started on this machine: the load test cannot be aimed at anyone else
// (principle 16), even when k6 is run by hand.
const baseUrl = __ENV['BASE_URL'] ?? '';
if (!/^http:\/\/127\.0\.0\.1:\d{1,5}$/.test(baseUrl)) {
  throw new Error(`BASE_URL must be http://127.0.0.1:<port>, the server started for this run, not "${baseUrl}".`);
}
const fault = readLoadFault(__ENV['LOAD_FAULT']);

/** Every chat request, judged by all the rules, not only by its status (spec 007). */
const chatFailed = new Rate('chat_failed');

export const options: Options = {
  vus: 10,
  duration: '1m',
  thresholds: {
    // Failed requests count too: a run in which every request timed out must not pass for lack of data.
    'http_req_duration{name:chat}': ['p(95)<500'],
    chat_failed: ['rate<0.01'],
  },
};

export function setup(): void {
  if (fault !== undefined) {
    console.warn(`LOAD_FAULT=${fault}: every chat request asks the server for this fault, to show a threshold failing.`);
  }
  const response = http.get(`${baseUrl}/api/health`, { timeout: '5s' });
  const body: unknown = response.status === 200 ? response.json() : undefined;
  const mode = typeof body === 'object' && body !== null && 'mode' in body ? body.mode : undefined;
  if (mode !== 'simulated') {
    throw new Error(`The load test measures simulated mode only, but ${baseUrl}/api/health reports ${String(mode)} (status ${response.status}).`);
  }
}

export default function (): void {
  // Each virtual user goes through the same rotation, so every run has the same mix of questions.
  const message = LOAD_QUESTIONS[__ITER % LOAD_QUESTIONS.length];
  const response = http.post(`${baseUrl}/api/chat`, JSON.stringify({ message }), {
    headers: { 'content-type': 'application/json', ...(fault ? { 'x-simulated-fault': fault } : {}) },
    timeout: '5s',
    tags: { name: 'chat' },
  });
  const body = typeof response.body === 'string' ? response.body : null;
  const findings = judgeResponse(response.status, body, response.error);
  const broken = new Set(findings.map(({ reason }) => reason));
  check(null, Object.fromEntries(REASONS.map((reason) => [`no ${reason}`, () => !broken.has(reason)])));
  chatFailed.add(findings.length > 0);
}
