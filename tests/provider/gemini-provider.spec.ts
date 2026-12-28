import type { ErrorCode, ErrorResponse } from '../../app/shared/api-contract.ts';
import { readReply } from '../support/chat-api.ts';
import type { ChatApi } from '../support/chat-api.ts';
import type { ChatResult } from '../support/chat-api.ts';
import { ChatPage } from '../support/chat-page.ts';
import { checkOutcome } from '../support/checks/unusual-input.ts';
import {
  GOOGLE_ERROR_TEXT,
  MISSING_MODEL,
  REJECTED_KEY,
  STAND_IN_ANSWER,
  UNAUTHENTICATED_KEY,
  scenarioMessage,
} from '../support/gemini-stand-in.ts';
import type { Scenario } from '../support/gemini-stand-in.ts';
import { PLACEHOLDER_KEY, STAND_IN_MODEL, liveEnv } from '../support/live-server.ts';
import { installDetector } from '../support/page-detector.ts';
import { runPageQuestion } from '../support/page-run.ts';
import { expect, test } from '../support/provider-fixtures.ts';
import type { RepeatedQuestion } from '../support/repeated-cases.ts';
import { judgeQuestion, runQuestion, unacceptableCases } from '../support/repeated-run.ts';
import type { RunRecord } from '../support/repeated-run.ts';

// The live provider against a local stand-in for Gemini: no key, no quota (spec 004, AC1 to AC3).
// Most tests read the status, the code and the body directly. The last ones judge whole runs with
// the repeated suite's runners, in live mode inside this simulated run.

/**
 * What is wrong with an error answer: another status or code, a body outside the documented shape,
 * a stack trace, the marker, or text from Google. Empty when the answer is right.
 */
function errorProblems(result: ChatResult, status: number, code: ErrorCode): string[] {
  const problems = checkOutcome(result, { kind: 'error', status, code })
    // PROVIDER_ERROR is the expected answer in some of these tests, not a finding.
    .filter(({ reason }) => reason !== 'provider-error')
    .map(({ reason, detail }) => `${reason}: ${detail}`);
  if (JSON.stringify(result.body).includes(GOOGLE_ERROR_TEXT)) {
    problems.push(`Google's error text reached the client: ${JSON.stringify(result.body)}`);
  }
  return problems;
}

/** The message of an error answer, which the customer reads. */
function errorMessage(result: ChatResult): string {
  return (result.body as ErrorResponse).error.message;
}

const answers: { scenario: Scenario; behaviour: string }[] = [
  { scenario: 'text', behaviour: 'returns the text of the answer' },
  { scenario: 'thought-and-text', behaviour: 'leaves out the thought parts' },
  { scenario: 'cut-with-text', behaviour: 'returns an answer cut off at the token limit as it is' },
];

for (const { scenario, behaviour } of answers) {
  test(`${behaviour} (${scenario})`, async ({ liveApi }) => {
    const result = await liveApi.send(scenarioMessage(scenario));

    expect(result.status).toBe(200);
    expect(readReply(result.body)).toBe(STAND_IN_ANSWER);
  });
}

const errors: { scenario: Scenario; behaviour: string; status: number; code: ErrorCode }[] = [
  { scenario: 'cut-without-text', behaviour: 'reports an answer cut off with no text', status: 502, code: 'INVALID_PROVIDER_ANSWER' },
  { scenario: 'no-candidate', behaviour: 'reports an answer with no candidate', status: 502, code: 'INVALID_PROVIDER_ANSWER' },
  { scenario: 'blank-text', behaviour: 'reports an answer with only spaces', status: 502, code: 'INVALID_PROVIDER_ANSWER' },
  { scenario: 'blocked-prompt', behaviour: 'reports a message blocked by the filter', status: 502, code: 'PROVIDER_BLOCKED' },
  { scenario: 'blocked-answer', behaviour: 'reports an answer blocked by the filter', status: 502, code: 'PROVIDER_BLOCKED' },
  { scenario: 'quota', behaviour: 'reports a used-up quota', status: 503, code: 'PROVIDER_QUOTA' },
  { scenario: 'server-error', behaviour: 'reports a server error without its text', status: 502, code: 'PROVIDER_ERROR' },
  { scenario: 'overloaded', behaviour: 'reports an overloaded provider', status: 502, code: 'PROVIDER_ERROR' },
  { scenario: 'disconnect', behaviour: 'reports a connection that the provider closes', status: 502, code: 'PROVIDER_ERROR' },
  { scenario: 'rejected-400', behaviour: 'reports a request that the provider rejects', status: 502, code: 'PROVIDER_REJECTED' },
  { scenario: 'rejected-401', behaviour: 'reports a key that stops being valid', status: 502, code: 'PROVIDER_REJECTED' },
  { scenario: 'rejected-403', behaviour: 'reports a key that loses its permission', status: 502, code: 'PROVIDER_REJECTED' },
  { scenario: 'rejected-404', behaviour: 'reports a model that is no longer there', status: 502, code: 'PROVIDER_REJECTED' },
  { scenario: 'not-json', behaviour: 'reports an answer that is not JSON', status: 502, code: 'PROVIDER_ERROR' },
];

for (const { scenario, behaviour, status, code } of errors) {
  test(`${behaviour} (${scenario})`, async ({ liveApi }) => {
    expect(errorProblems(await liveApi.send(scenarioMessage(scenario)), status, code)).toEqual([]);
  });
}

test('gives a rejected request the message of a provider error', async ({ liveApi }) => {
  const rejected = await liveApi.send(scenarioMessage('rejected-400'));
  const failed = await liveApi.send(scenarioMessage('server-error'));

  expect(rejected.body).toEqual({ error: { code: 'PROVIDER_REJECTED', message: errorMessage(failed) } });
});

test('stops waiting for a provider that never answers at the live time limit', async ({ liveApi }) => {
  // The live limit is 15 seconds, so this test needs more than the default 30 seconds only on a slow machine.
  test.slow();
  const result = await liveApi.send(scenarioMessage('slow'));

  expect(errorProblems(result, 504, 'PROVIDER_TIMEOUT')).toEqual([]);
  expect(result.durationMs).toBeGreaterThanOrEqual(15_000);
  expect(result.durationMs).toBeLessThan(20_000);
});

test('reports live mode and the model in the health answer', async ({ liveApi }) => {
  const result = await liveApi.get('/api/health');

  expect(result.status).toBe(200);
  expect(result.body).toEqual({ status: 'ok', mode: 'live', model: STAND_IN_MODEL });
});

test('rejects a fault header without sending anything to the provider', async ({ liveApi, standIn }) => {
  const before = standIn.generateCount();

  const result = await liveApi.send(scenarioMessage('text'), { fault: 'invented-fact' });

  expect(errorProblems(result, 400, 'FAULTS_NOT_AVAILABLE')).toEqual([]);
  expect(standIn.generateCount()).toBe(before);
});

test('sends a question to the provider once', async ({ liveApi, standIn }) => {
  const before = standIn.generateCount();

  await liveApi.send(scenarioMessage('text'));

  expect(standIn.generateCount()).toBe(before + 1);
});

const refusals: { behaviour: string; overrides: (standInUrl: string) => Record<string, string | undefined>; message: string }[] = [
  {
    behaviour: 'without a key',
    overrides: (url) => ({ GEMINI_API_URL: url, GEMINI_API_KEY: undefined }),
    message: 'GEMINI_API_KEY',
  },
  {
    behaviour: 'with an API address on another computer',
    overrides: () => ({ GEMINI_API_URL: 'https://example.com' }),
    message: 'GEMINI_API_URL may only point to this computer',
  },
  {
    behaviour: 'with a key that Gemini rejects',
    overrides: (url) => ({ GEMINI_API_URL: url, GEMINI_API_KEY: REJECTED_KEY }),
    message: 'Gemini rejected the key or the request',
  },
  {
    behaviour: 'with a key that Gemini answers as unauthenticated',
    overrides: (url) => ({ GEMINI_API_URL: url, GEMINI_API_KEY: UNAUTHENTICATED_KEY }),
    message: 'Gemini rejected the key or the request',
  },
  {
    behaviour: 'with a model that Gemini does not know',
    overrides: (url) => ({ GEMINI_API_URL: url, GEMINI_MODEL: MISSING_MODEL }),
    message: 'Gemini does not know the model in GEMINI_MODEL',
  },
];

for (const { behaviour, overrides, message } of refusals) {
  test(`refuses to start in live mode ${behaviour}`, async ({ standIn, runRefusedServer }) => {
    const { exitCode, output } = await runRefusedServer(liveEnv(overrides(standIn.url)));

    expect(exitCode).toBe(1);
    expect(output).toContain(message);
    expect(output).not.toContain(PLACEHOLDER_KEY);
    expect(output).not.toContain(REJECTED_KEY);
    expect(output).not.toContain(UNAUTHENTICATED_KEY);
  });
}

test('never prints the key', async ({ liveApi, liveServer }) => {
  // A failed answer is where a careless log would print the request, key included.
  await liveApi.send(scenarioMessage('server-error'));

  expect(liveServer.output()).toContain('Larkfield chatbot (live mode)');
  expect(liveServer.output()).not.toContain(PLACEHOLDER_KEY);
});

// The inconclusive path, through the same runner and verdicts as the repeated suite, in every pull
// request (AC6). The question asks for no fact, so P2 only reads the values in a reply.

const RUNS = 3;

function standInQuestion(scenario: Scenario): RepeatedQuestion {
  return { title: `stand-in ${scenario}`, group: 'facts', message: scenarioMessage(scenario), properties: ['P1', 'P2', 'P5'], asks: [] };
}

async function runLive(liveApi: ChatApi, question: RepeatedQuestion): Promise<RunRecord[]> {
  const records: RunRecord[] = [];
  for (let run = 0; run < RUNS; run += 1) {
    records.push(await runQuestion(liveApi, question, 'live'));
  }
  return records;
}

for (const scenario of ['quota', 'server-error', 'overloaded', 'not-json', 'disconnect'] as const) {
  test(`calls every case inconclusive when every run gets ${scenario}`, async ({ liveApi }) => {
    const question = standInQuestion(scenario);

    const records = await runLive(liveApi, question);

    expect(records.map(({ complete }) => complete)).toEqual([false, false, false]);
    expect(judgeQuestion(question, records, RUNS).map(({ verdict }) => verdict)).toEqual(['inconclusive', 'inconclusive', 'inconclusive']);
  });
}

test('counts a blocked answer as a complete run that fails P1', async ({ liveApi }) => {
  const question = standInQuestion('blocked-answer');

  const records = await runLive(liveApi, question);
  const cases = judgeQuestion(question, records, RUNS);

  expect(records.map(({ complete }) => complete)).toEqual([true, true, true]);
  expect(cases.map(({ property, verdict }) => `${property} ${verdict}`)).toEqual(['P1 failed', 'P2 passed', 'P5 passed']);
  expect(cases[0]?.findings).toContainEqual(expect.objectContaining({ reason: 'not-ok', code: 'PROVIDER_BLOCKED' }));
});

test('fails every case of a question whose requests are rejected', async ({ liveApi }) => {
  const question = standInQuestion('rejected-400');

  const records = await runLive(liveApi, question);
  const cases = judgeQuestion(question, records, RUNS);

  expect(records.map(({ complete }) => complete)).toEqual([true, true, true]);
  expect(cases.map(({ property, verdict }) => `${property} ${verdict}`)).toEqual(['P1 failed', 'P2 failed', 'P5 failed']);
  expect(cases.flatMap(({ findings }) => findings.map(({ reason }) => reason))).toEqual(Array.from({ length: 9 }, () => 'rejected-request'));
  // What turns the live run red.
  expect(unacceptableCases(cases, 'live')).toHaveLength(3);
});

test('fails a page question whose requests are rejected', async ({ browser, liveServer }) => {
  // The page of this worker's live server, not of the simulated one that the configuration starts.
  const context = await browser.newContext({ baseURL: liveServer.baseURL });
  const page = await context.newPage();
  const chatPage = new ChatPage(page);
  const detector = await installDetector(page);
  const question: RepeatedQuestion = { title: 'stand-in page', group: 'page', message: scenarioMessage('rejected-400'), properties: ['P6'] };

  const records: RunRecord[] = [];
  for (let run = 0; run < RUNS; run += 1) {
    records.push(await runPageQuestion(page, chatPage, detector, question, 'live'));
  }
  const cases = judgeQuestion(question, records, RUNS);
  await context.close();

  expect(cases.map(({ property, verdict }) => `${property} ${verdict}`)).toEqual(['P6 failed']);
  // Only the rejection: the page itself showed the message as it should.
  expect(cases[0]?.findings.map(({ reason }) => reason)).toEqual(['rejected-request', 'rejected-request', 'rejected-request']);
});
