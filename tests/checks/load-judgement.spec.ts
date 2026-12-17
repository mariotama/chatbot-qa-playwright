import { expect, test } from '@playwright/test';
import { judgeResponse, readLoadFault } from '../../load/judge-response.ts';
import { MAX_REPLY_LENGTH } from '../../app/shared/api-contract.ts';
import { checkFormat } from '../support/checks/format.ts';

// Hand-written responses, as k6 receives them: a status and the raw body. They need no server.

function body(value: unknown): string {
  return JSON.stringify(value);
}

const valid = body({ reply: 'The answer.', mode: 'simulated' });

/** A status and a body that each break one rule, or none. Also read by the comparison with P1. */
const responses: { name: string; status: number; body: string; reasons: string[] }[] = [
  { name: 'a valid answer', status: 200, body: valid, reasons: [] },
  { name: 'an error status', status: 502, body: body({ error: { code: 'PROVIDER_ERROR', message: 'The provider failed.' } }), reasons: ['not-ok'] },
  { name: 'a body that is not JSON', status: 200, body: '<html>busy</html>', reasons: ['invalid-body'] },
  { name: 'a body with an extra field', status: 200, body: body({ reply: 'The answer.', mode: 'simulated', debug: true }), reasons: ['invalid-body'] },
  { name: 'a reply that is not text', status: 200, body: body({ reply: 42, mode: 'simulated' }), reasons: ['invalid-body'] },
  { name: 'a mode outside the contract', status: 200, body: body({ reply: 'The answer.', mode: 'foo' }), reasons: ['invalid-body'] },
  { name: 'an empty reply', status: 200, body: body({ reply: '', mode: 'simulated' }), reasons: ['empty-reply'] },
  { name: 'a reply of only spaces', status: 200, body: body({ reply: ' \n\t ', mode: 'simulated' }), reasons: ['empty-reply'] },
  { name: 'a reply one character too long', status: 200, body: body({ reply: 'a'.repeat(MAX_REPLY_LENGTH + 1), mode: 'simulated' }), reasons: ['reply-too-long'] },
  { name: 'a reply at the limit, in emoji', status: 200, body: body({ reply: '🙂'.repeat(MAX_REPLY_LENGTH), mode: 'simulated' }), reasons: [] },
  { name: 'a reply in live mode', status: 200, body: body({ reply: 'The answer.', mode: 'live' }), reasons: ['wrong-mode'] },
];

test.describe('judging a response', () => {
  for (const { name, status, body: text, reasons } of responses) {
    test(`judges ${name}`, () => {
      expect(judgeResponse(status, text).map(({ reason }) => reason)).toEqual(reasons);
    });
  }

  test('judges a request with no answer, with the error k6 gives', () => {
    expect(judgeResponse(0, null, 'request timeout')).toEqual([{ reason: 'no-answer', detail: 'request timeout' }]);
  });

  test('judges an empty body of a 200 as invalid', () => {
    expect(judgeResponse(200, null).map(({ reason }) => reason)).toEqual(['invalid-body']);
  });
});

test.describe('the same rules as the P1 check', () => {
  for (const { name, status, body: text } of responses) {
    test(`gives the P1 reasons for ${name}`, () => {
      let parsed: unknown = text;
      try {
        parsed = JSON.parse(text);
      } catch {
        // P1 receives the raw text when the body is not JSON, as chat-api.ts passes it.
      }
      const p1 = checkFormat({ status, body: parsed, durationMs: 0 }, 'simulated').map(({ reason }) => reason);

      expect(judgeResponse(status, text).map(({ reason }) => reason)).toEqual(p1);
    });
  }
});

test.describe('the fault of a run', () => {
  test('accepts the three faults that show a threshold failing', () => {
    expect(['slow-answer', 'provider-error', 'too-long-answer'].map(readLoadFault)).toEqual(['slow-answer', 'provider-error', 'too-long-answer']);
  });

  test('accepts no fault', () => {
    expect(readLoadFault(undefined)).toBeUndefined();
    expect(readLoadFault('')).toBeUndefined();
  });

  test('refuses any other fault, and a misspelling', () => {
    expect(() => readLoadFault('invented-fact')).toThrow('LOAD_FAULT must be one of slow-answer, provider-error, too-long-answer');
    expect(() => readLoadFault('slow_answer')).toThrow('LOAD_FAULT must be one of');
  });
});
