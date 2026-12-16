import { spawn } from 'node:child_process';
import type { ChildProcess } from 'node:child_process';
import { fileURLToPath } from 'node:url';

/** A placeholder, never a real key. A test shows that no output ever contains it. */
export const PLACEHOLDER_KEY = 'placeholder-key';
export const STAND_IN_MODEL = 'stand-in-model';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const READY = /Larkfield chatbot \(live mode\): (http:\/\/127\.0\.0\.1:\d+)/;

/**
 * The environment of a live server under test, built explicitly: every CHAT_ and GEMINI_ variable
 * of the shell is removed, so a real key can never reach the stand-in tests (plan 004). A value of
 * undefined in `overrides` removes that variable.
 */
export function liveEnv(overrides: Record<string, string | undefined>): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {};
  for (const [name, value] of Object.entries(process.env)) {
    if (!name.startsWith('CHAT_') && !name.startsWith('GEMINI_')) {
      env[name] = value;
    }
  }
  const settings: Record<string, string | undefined> = {
    CHAT_PROVIDER: 'live',
    GEMINI_API_KEY: PLACEHOLDER_KEY,
    GEMINI_MODEL: STAND_IN_MODEL,
    PORT: '0',
    ...overrides,
  };
  for (const [name, value] of Object.entries(settings)) {
    if (value === undefined) {
      delete env[name];
    } else {
      env[name] = value;
    }
  }
  return env;
}

export interface LiveServer {
  baseURL: string;
  /** Everything the process printed so far. */
  output(): string;
  stop(): Promise<void>;
}

/** Runs the server with plain node, without --env-file, so .env is never read. */
function startProcess(env: NodeJS.ProcessEnv): { child: ChildProcess; output: () => string } {
  const child = spawn(process.execPath, ['app/server/main.ts'], { cwd: ROOT, env, stdio: ['ignore', 'pipe', 'pipe'] });
  let output = '';
  child.stdout?.on('data', (chunk: Buffer) => {
    output += chunk.toString('utf8');
  });
  child.stderr?.on('data', (chunk: Buffer) => {
    output += chunk.toString('utf8');
  });
  return { child, output: () => output };
}

/**
 * Ready only when this process prints its own line, so the port is its own and no other server
 * can answer in its place. It fails if the process exits first.
 */
export function startLiveServer(env: NodeJS.ProcessEnv): Promise<LiveServer> {
  const { child, output } = startProcess(env);
  const exited = new Promise<void>((resolve) => child.once('exit', () => resolve()));

  return new Promise<LiveServer>((resolve, reject) => {
    const onData = (): void => {
      const baseURL = READY.exec(output())?.[1];
      if (baseURL !== undefined && child.exitCode === null) {
        child.stdout?.off('data', onData);
        resolve({
          baseURL,
          output,
          stop: async () => {
            if (child.exitCode === null) {
              child.kill();
              await exited;
            }
          },
        });
      }
    };
    child.stdout?.on('data', onData);
    child.once('exit', (code) => reject(new Error(`The live server stopped before it was ready (exit ${code}): ${output()}`)));
  });
}

export interface ServerRun {
  /** The exit code and the output, once the process stops by itself. */
  exited: Promise<{ exitCode: number | null; output: string }>;
  /** Stops the process if it is still running, so a server that wrongly starts is never left behind. */
  stop(): Promise<void>;
}

/** Runs a server that is expected to refuse to start. */
export function runServer(env: NodeJS.ProcessEnv): ServerRun {
  const { child, output } = startProcess(env);
  const exited = new Promise<{ exitCode: number | null; output: string }>((resolve) => {
    child.once('exit', (exitCode) => resolve({ exitCode, output: output() }));
  });
  return {
    exited,
    stop: async () => {
      if (child.exitCode === null && child.signalCode === null) {
        child.kill();
        await exited;
      }
    },
  };
}
