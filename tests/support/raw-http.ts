import { connect } from 'node:net';

export interface RawRequest {
  method: 'GET' | 'POST';
  path: string;
  version: '1.0' | '1.1';
  /** Sent as written. Left out when undefined, which no HTTP client library allows. */
  host?: string;
  headers?: Record<string, string>;
  body?: string;
}

export interface RawResponse {
  status: number;
  /** Header names in lower case. */
  headers: Map<string, string>;
  body: string;
}

const TIME_LIMIT_MS = 5_000;

/**
 * Sends one HTTP request over a socket and reads the answer until the server closes it (spec 009).
 * A client library sets Host from the address, so the host checks need their own requests.
 */
export function rawRequest(port: number, { method, path, version, host, headers = {}, body = '' }: RawRequest): Promise<RawResponse> {
  const lines = [
    `${method} ${path} HTTP/${version}`,
    ...(host === undefined ? [] : [`Host: ${host}`]),
    'Connection: close',
    ...Object.entries(headers).map(([name, value]) => `${name}: ${value}`),
    ...(body === '' ? [] : [`Content-Length: ${Buffer.byteLength(body)}`]),
  ];
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    // Written, not ended: a half-closed socket can be closed by the server before an answer that
    // takes time is sent. `Connection: close` makes the server close it after the answer.
    const socket = connect(port, '127.0.0.1', () => socket.write(`${lines.join('\r\n')}\r\n\r\n${body}`));
    socket.setTimeout(TIME_LIMIT_MS, () => socket.destroy(new Error(`No complete answer within ${TIME_LIMIT_MS} ms.`)));
    socket.on('data', (chunk: Buffer) => chunks.push(chunk));
    socket.on('error', reject);
    socket.on('close', () => {
      const text = Buffer.concat(chunks).toString('utf8');
      const split = text.indexOf('\r\n\r\n');
      const [statusLine = '', ...headerLines] = text.slice(0, split === -1 ? text.length : split).split('\r\n');
      const status = Number(statusLine.split(' ')[1]);
      if (!Number.isInteger(status)) {
        reject(new Error(`The server sent no status line: "${statusLine}".`));
        return;
      }
      const fields = new Map(
        headerLines.map((line) => [line.slice(0, line.indexOf(':')).trim().toLowerCase(), line.slice(line.indexOf(':') + 1).trim()] as const),
      );
      resolve({ status, headers: fields, body: split === -1 ? '' : text.slice(split + 4) });
    });
  });
}
