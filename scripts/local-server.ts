// Starts, checks and stops the chat server in simulated mode, for the scripts that need their own:
// the load test and the screenshots (spec 011, part 7). It never reads .env, and the server never
// receives GEMINI_API_KEY, which simulated mode does not use.
import { spawn } from 'node:child_process';
import type { ChildProcess } from 'node:child_process';
import { createServer } from 'node:net';

/** An error whose message is for the user: the script prints it and exits with 1, without a stack. */
export class StopError extends Error {}

export const HOST = '127.0.0.1';

const START_LIMIT_MS = 30_000;

/** Stops with `busyMessage` if something already listens on the port. */
export async function checkPortIsFree(port: number, busyMessage: string): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const probe = createServer();
    probe.once('error', () => reject(new StopError(busyMessage)));
    probe.listen(port, HOST, () => probe.close(() => resolve()));
  });
}

/** The server's environment: the terminal's, in simulated mode on the port, without the key. */
export function simulatedServerEnv(port: number, base: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...base, CHAT_PROVIDER: 'simulated', PORT: String(port) };
  delete env['GEMINI_API_KEY'];
  return env;
}

/**
 * Starts the server and waits for its own start line, not for any answer on the port, so another
 * process that took the port meanwhile cannot be used by mistake. No --env-file: .env is never read.
 */
export async function startSimulatedServer(port: number): Promise<ChildProcess> {
  const server = spawn(process.execPath, ['app/server/main.ts'], {
    env: simulatedServerEnv(port, process.env),
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const expected = `Larkfield chatbot (simulated mode): http://${HOST}:${port}`;
  let output = '';
  try {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new StopError(`The server did not start within ${START_LIMIT_MS / 1000} seconds.`)), START_LIMIT_MS);
      const read = (chunk: Buffer): void => {
        output += chunk.toString();
        if (output.includes(expected)) {
          clearTimeout(timer);
          resolve();
        }
      };
      server.stdout?.on('data', read);
      server.stderr?.on('data', read);
      server.once('exit', (code) => {
        clearTimeout(timer);
        reject(new StopError(`The server stopped before it started listening, with code ${String(code)}.`));
      });
    });
  } catch (error) {
    await stopServer(server);
    throw new StopError(`${error instanceof Error ? error.message : String(error)}\nThe server's output:\n${output.trim() || '(none)'}`);
  }
  return server;
}

/** Stops the server, if it is still running, and waits for it to exit. */
export async function stopServer(server: ChildProcess): Promise<void> {
  if (server.exitCode !== null || server.signalCode !== null) {
    return;
  }
  const exited = new Promise<void>((resolve) => server.once('exit', () => resolve()));
  server.kill();
  await exited;
}

/** Stops with `wrongModeMessage(mode)` unless /api/health reports simulated mode. */
export async function checkSimulatedMode(baseUrl: string, wrongModeMessage: (mode: string) => string): Promise<void> {
  const response = await fetch(`${baseUrl}/api/health`);
  const body: unknown = await response.json();
  const mode = typeof body === 'object' && body !== null && 'mode' in body ? body.mode : undefined;
  if (mode !== 'simulated') {
    throw new StopError(wrongModeMessage(String(mode)));
  }
}
