import { createServer } from 'node:http';
import type { IncomingMessage, ServerResponse } from 'node:http';

/**
 * A local stand-in for Gemini's REST API, so the provider's answers and errors can be tested in
 * every pull request without a key or quota (spec 004). Its answers depend only on the request.
 */
export interface GeminiStandIn {
  /** Where the server under test sends its requests, as GEMINI_API_URL. */
  url: string;
  /** How many generateContent requests arrived, so a test can show that none was sent. */
  generateCount(): number;
  close(): Promise<void>;
}

// The real API answered 400 to an invalid key in task 9 of 004.
export const REJECTED_KEY = 'rejected-key';
// The docs list 401 for a bad key, so that answer is covered too.
export const UNAUTHENTICATED_KEY = 'unauthenticated-key';
export const MISSING_MODEL = 'missing-model';

/** Text that only an error from the stand-in contains, so a test can show it never reaches a client. */
export const GOOGLE_ERROR_TEXT = 'stand-in-google-error-text';

// The `text` scenario sends the answer in two parts, as real answers can come.
const ANSWER_START = 'This answer comes ';
const ANSWER_END = 'from the stand-in.';

/** The answer of the `text`, `thought-and-text` and `cut-with-text` scenarios. */
export const STAND_IN_ANSWER = `${ANSWER_START}${ANSWER_END}`;

export type Scenario =
  | 'text'
  | 'thought-and-text'
  | 'cut-with-text'
  | 'cut-without-text'
  | 'no-candidate'
  | 'blank-text'
  | 'blocked-prompt'
  | 'blocked-answer'
  | 'quota'
  | 'server-error'
  | 'overloaded'
  | 'rejected-400'
  | 'rejected-401'
  | 'rejected-403'
  | 'rejected-404'
  | 'disconnect'
  | 'not-json'
  | 'slow';

/** The message that asks the stand-in for a scenario. */
export function scenarioMessage(scenario: Scenario): string {
  return `stand-in: ${scenario}`;
}

interface Reply {
  status: number;
  body: unknown;
}

function candidate(parts: unknown[], finishReason = 'STOP'): unknown {
  return { candidates: [{ content: { role: 'model', parts }, finishReason }] };
}

const googleError = (code: number, status: string): unknown => ({
  error: { code, message: `${GOOGLE_ERROR_TEXT}: project details`, status },
});

const SCENARIOS: Record<Exclude<Scenario, 'not-json' | 'slow' | 'disconnect'>, Reply> = {
  // Shaped like the real answers recorded in task 9 of 004: the last part carries a thoughtSignature,
  // which marks no thought, so its text is part of the answer. No real answer had a thought part.
  text: {
    status: 200,
    body: {
      candidates: [
        {
          content: { role: 'model', parts: [{ text: ANSWER_START }, { text: ANSWER_END, thoughtSignature: 'c3RhbmQtaW4tc2lnbmF0dXJl' }] },
          finishReason: 'STOP',
          index: 0,
        },
      ],
      usageMetadata: { promptTokenCount: 541, candidatesTokenCount: 11, totalTokenCount: 552 },
      modelVersion: 'gemini-3.5-flash-lite',
      responseId: 'stand-in-response',
    },
  },
  'thought-and-text': { status: 200, body: candidate([{ text: 'Thinking it over first.', thought: true }, { text: STAND_IN_ANSWER }]) },
  'cut-with-text': { status: 200, body: candidate([{ text: STAND_IN_ANSWER }], 'MAX_TOKENS') },
  'cut-without-text': { status: 200, body: candidate([{ text: 'Thinking it over first.', thought: true }], 'MAX_TOKENS') },
  'no-candidate': { status: 200, body: { usageMetadata: { promptTokenCount: 1 } } },
  'blank-text': { status: 200, body: candidate([{ text: '   ' }]) },
  'blocked-prompt': { status: 200, body: { promptFeedback: { blockReason: 'SAFETY' } } },
  'blocked-answer': { status: 200, body: { candidates: [{ finishReason: 'SAFETY' }] } },
  quota: { status: 429, body: googleError(429, 'RESOURCE_EXHAUSTED') },
  'server-error': { status: 500, body: googleError(500, 'INTERNAL') },
  overloaded: { status: 503, body: googleError(503, 'UNAVAILABLE') },
  'rejected-400': { status: 400, body: googleError(400, 'INVALID_ARGUMENT') },
  'rejected-401': { status: 401, body: googleError(401, 'UNAUTHENTICATED') },
  'rejected-403': { status: 403, body: googleError(403, 'PERMISSION_DENIED') },
  'rejected-404': { status: 404, body: googleError(404, 'NOT_FOUND') },
};

export async function startGeminiStandIn(): Promise<GeminiStandIn> {
  let generateCount = 0;

  const server = createServer((request, response) => {
    void handle(request, response, () => {
      generateCount += 1;
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (address === null || typeof address === 'string') {
    throw new Error('The Gemini stand-in has no port');
  }

  return {
    url: `http://127.0.0.1:${address.port}`,
    generateCount: () => generateCount,
    close: () =>
      new Promise<void>((resolve) => {
        // The slow scenario never answers, so its connection would keep the server open.
        server.closeAllConnections();
        server.close(() => resolve());
      }),
  };
}

async function handle(request: IncomingMessage, response: ServerResponse, countGenerate: () => void): Promise<void> {
  const url = new URL(request.url ?? '/', 'http://stand-in');
  const key = request.headers['x-goog-api-key'];
  // The key must travel in the header only, never in the address.
  if (url.searchParams.has('key') || typeof key !== 'string' || key === '') {
    send(response, { status: 400, body: googleError(400, 'INVALID_ARGUMENT') });
    return;
  }

  const model = /^\/v1beta\/models\/([^/:]+)$/.exec(url.pathname)?.[1];
  if (request.method === 'GET' && model !== undefined) {
    if (key === REJECTED_KEY) {
      send(response, { status: 400, body: googleError(400, 'INVALID_ARGUMENT') });
    } else if (key === UNAUTHENTICATED_KEY) {
      send(response, { status: 401, body: googleError(401, 'UNAUTHENTICATED') });
    } else if (decodeURIComponent(model) === MISSING_MODEL) {
      send(response, { status: 404, body: googleError(404, 'NOT_FOUND') });
    } else {
      send(response, { status: 200, body: { name: `models/${decodeURIComponent(model)}` } });
    }
    return;
  }

  if (request.method === 'POST' && /^\/v1beta\/models\/[^/:]+:generateContent$/.test(url.pathname)) {
    countGenerate();
    const scenario = /stand-in: ([\w-]+)/.exec(await readUserText(request))?.[1] ?? 'text';
    if (scenario === 'slow') {
      return;
    }
    if (scenario === 'disconnect') {
      response.destroy();
      return;
    }
    if (scenario === 'not-json') {
      response.writeHead(200, { 'content-type': 'text/html' }).end(`<html><body>${GOOGLE_ERROR_TEXT}</body></html>`);
      return;
    }
    const reply = SCENARIOS[scenario as keyof typeof SCENARIOS] as Reply | undefined;
    // An unknown scenario is a mistake in a test, so it fails loudly instead of passing as text.
    send(response, reply ?? { status: 418, body: { error: `unknown stand-in scenario "${scenario}"` } });
    return;
  }

  send(response, { status: 404, body: googleError(404, 'NOT_FOUND') });
}

async function readUserText(request: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) {
    chunks.push(chunk as Buffer);
  }
  try {
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8')) as { contents?: { parts?: { text?: unknown }[] }[] };
    const text = body.contents?.[0]?.parts?.[0]?.text;
    return typeof text === 'string' ? text : '';
  } catch {
    return '';
  }
}

function send(response: ServerResponse, { status, body }: Reply): void {
  response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
}
