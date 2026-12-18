import type { APIResponse } from '@playwright/test';
import { readErrorCode, readErrorMessage } from '../support/chat-api.ts';
import { expect, test } from '../support/fixtures.ts';
import { rawRequest } from '../support/raw-http.ts';
import type { RawRequest, RawResponse } from '../support/raw-http.ts';
import { firstProduct } from '../support/shop.ts';

// The server answers only for this machine's names, and sends two headers on every response (spec 009).
// Requests with a chosen Host, or none, are written by hand, since a client library sets Host itself.

// The values of spec 009, written here because tests treat the app as a black box.
const SECURITY_HEADERS = { 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "frame-ancestors 'none'" };

const question = JSON.stringify({ message: `How much is the ${firstProduct().name.toLowerCase()}?` });

function requests(host: string | undefined): RawRequest[] {
  return [
    { method: 'GET', path: '/api/health', version: '1.1', host },
    { method: 'POST', path: '/api/chat', version: '1.1', host, headers: { 'Content-Type': 'application/json' }, body: question },
    { method: 'GET', path: '/', version: '1.1', host },
  ];
}

function portOf(baseURL: string | undefined): number {
  return Number(new URL(baseURL ?? '').port);
}

function parse(body: string): unknown {
  try {
    return JSON.parse(body);
  } catch {
    return undefined;
  }
}

function headersOf(response: RawResponse | APIResponse): Map<string, string> {
  return 'headers' in response && response.headers instanceof Map ? response.headers : new Map(Object.entries((response as APIResponse).headers()));
}

function expectSecurityHeaders(response: RawResponse | APIResponse): void {
  const headers = headersOf(response);
  expect(headers.get('x-content-type-options')).toBe(SECURITY_HEADERS['X-Content-Type-Options']);
  expect(headers.get('content-security-policy')).toBe(SECURITY_HEADERS['Content-Security-Policy']);
}

for (const host of ['127.0.0.1', 'localhost', 'LOCALHOST']) {
  test(`answers requests for ${host}`, async ({ baseURL }) => {
    const port = portOf(baseURL);

    for (const request of requests(`${host}:${port}`)) {
      const response = await rawRequest(port, request);

      expect(response.status, `${request.method} ${request.path}`).toBe(200);
    }
  });
}

const refusedHosts = (port: number): string[] => [
  `rebind.example:${port}`,
  'localhost.example',
  `localhost.example:${port}`,
  '127.0.0.1.rebind.example',
  `127.0.0.1.rebind.example:${port}`,
  `localhost:${port}@evil.example`,
];

test('refuses requests for any other name, without repeating it', async ({ baseURL }) => {
  const port = portOf(baseURL);

  for (const host of refusedHosts(port)) {
    for (const request of requests(host)) {
      const response = await rawRequest(port, request);
      const label = `${request.method} ${request.path} for ${host}`;

      expect(response.status, label).toBe(403);
      expect(readErrorCode(parse(response.body)), label).toBe('FORBIDDEN_HOST');
      // The message names the local addresses, so the check looks for the part that is not local.
      expect(readErrorMessage(parse(response.body)), label).not.toMatch(/example/);
      expectSecurityHeaders(response);
    }
  }
});

test('refuses an HTTP/1.0 request without a Host header', async ({ baseURL }) => {
  const response = await rawRequest(portOf(baseURL), { method: 'GET', path: '/api/health', version: '1.0' });

  expect(response.status).toBe(403);
  expect(readErrorCode(parse(response.body))).toBe('FORBIDDEN_HOST');
});

test('leaves an HTTP/1.1 request without a Host header to Node, which refuses it', async ({ baseURL }) => {
  const response = await rawRequest(portOf(baseURL), { method: 'GET', path: '/api/health', version: '1.1' });

  expect(response.status).toBe(400);
});

test('refuses a chat request for another name before it reaches the provider', async ({ baseURL }) => {
  const port = portOf(baseURL);
  const response = await rawRequest(port, {
    method: 'POST',
    path: '/api/chat',
    version: '1.1',
    host: `rebind.example:${port}`,
    // The provider would wait for its time limit and answer 504.
    headers: { 'Content-Type': 'application/json', 'X-Simulated-Fault': 'slow-answer' },
    body: question,
  });

  expect(response.status).toBe(403);
});

test('sends both security headers on every response', async ({ request }) => {
  const responses: [string, APIResponse, number][] = [
    ['the page', await request.get('/'), 200],
    ['its script', await request.get('/chat-page.js'), 200],
    ['the health endpoint', await request.get('/api/health'), 200],
    ['a chat answer', await request.post('/api/chat', { headers: { 'content-type': 'application/json' }, data: question }), 200],
    ['a 400', await request.post('/api/chat', { headers: { 'content-type': 'application/json' }, data: JSON.stringify({ message: ' ' }) }), 400],
    ['an API 404', await request.get('/api/missing'), 404],
    ['a page 404', await request.get('/missing.html'), 404],
  ];

  for (const [name, response, status] of responses) {
    expect(response.status(), name).toBe(status);
    expectSecurityHeaders(response);
  }
  expect(readErrorCode(await responses[6]![1].json())).toBe('NOT_FOUND');
});
