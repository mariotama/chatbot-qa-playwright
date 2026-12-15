import type { APIRequestContext } from '@playwright/test';

export interface ChatResult {
  status: number;
  /** The parsed JSON, or the raw text if the response is not JSON. Tests narrow it. */
  body: unknown;
  /** Measured by the client, so it includes the time spent waiting for the answer. */
  durationMs: number;
}

export interface SendOptions {
  /** Name of a simulated fault, sent in the X-Simulated-Fault header. */
  fault?: string;
}

function parse(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/** The answer text of a successful response, or undefined if the body has none. */
export function readReply(body: unknown): string | undefined {
  const reply = isRecord(body) ? body['reply'] : undefined;
  return typeof reply === 'string' ? reply : undefined;
}

/** The code of an error response, or undefined if the body is not one. */
export function readErrorCode(body: unknown): string | undefined {
  const error = isRecord(body) ? body['error'] : undefined;
  const code = isRecord(error) ? error['code'] : undefined;
  return typeof code === 'string' ? code : undefined;
}

/** The message of an error response, which is the text the page shows. */
export function readErrorMessage(body: unknown): string | undefined {
  const error = isRecord(body) ? body['error'] : undefined;
  const message = isRecord(error) ? error['message'] : undefined;
  return typeof message === 'string' ? message : undefined;
}

/** Sends chat requests and reports what came back. It makes no assertions. */
export class ChatApi {
  private readonly request: APIRequestContext;

  constructor(request: APIRequestContext) {
    this.request = request;
  }

  send(message: string, options: SendOptions = {}): Promise<ChatResult> {
    return this.sendRaw(JSON.stringify({ message }), 'application/json', options);
  }

  /** Sends a GET request to any path, for the cases outside the chat endpoint. */
  async get(path: string): Promise<ChatResult> {
    const start = performance.now();
    const response = await this.request.get(path);
    const text = await response.text();
    const durationMs = performance.now() - start;

    return { status: response.status(), body: parse(text), durationMs };
  }

  /** Sends any body with any content type, for the validation cases. */
  async sendRaw(body: string, contentType: string, options: SendOptions = {}): Promise<ChatResult> {
    const headers: Record<string, string> = { 'Content-Type': contentType };
    if (options.fault !== undefined) {
      headers['X-Simulated-Fault'] = options.fault;
    }

    const start = performance.now();
    // A Buffer is sent as it is. With a JSON content type, Playwright would turn a string that is
    // not valid JSON into a JSON string, so a malformed body would never reach the server.
    const response = await this.request.post('/api/chat', { data: Buffer.from(body, 'utf8'), headers });
    const text = await response.text();
    const durationMs = performance.now() - start;

    return { status: response.status(), body: parse(text), durationMs };
  }
}
