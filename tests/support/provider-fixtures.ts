import { expect, test as base } from '@playwright/test';
import { ChatApi } from './chat-api.ts';
import { startGeminiStandIn } from './gemini-stand-in.ts';
import type { GeminiStandIn } from './gemini-stand-in.ts';
import { liveEnv, runServer, startLiveServer } from './live-server.ts';
import type { LiveServer } from './live-server.ts';

interface WorkerFixtures {
  standIn: GeminiStandIn;
  liveServer: LiveServer;
}

interface TestFixtures {
  /** Sends requests to this worker's live server, which talks to this worker's stand-in. */
  liveApi: ChatApi;
  /** Runs a server that should refuse to start, and waits for it to stop. */
  runRefusedServer: (env: NodeJS.ProcessEnv) => Promise<{ exitCode: number | null; output: string }>;
}

// One stand-in and one live server per worker, each on its own free port. Tests in a worker run
// one after another, so the stand-in's request count before and after a test belongs to that test.
export const test = base.extend<TestFixtures, WorkerFixtures>({
  standIn: [
    // Playwright reads the fixture's dependencies from this pattern, and this one has none.
    async ({}, use) => {
      const standIn = await startGeminiStandIn();
      await use(standIn);
      await standIn.close();
    },
    { scope: 'worker' },
  ],
  liveServer: [
    async ({ standIn }, use) => {
      const server = await startLiveServer(liveEnv({ GEMINI_API_URL: standIn.url }));
      await use(server);
      await server.stop();
    },
    { scope: 'worker' },
  ],
  // A server that starts by mistake is stopped when its test ends, even if the test timed out.
  // Playwright reads the fixture's dependencies from this pattern, and this one has none.
  runRefusedServer: async ({}, use) => {
    const runs: ReturnType<typeof runServer>[] = [];
    await use((env) => {
      const run = runServer(env);
      runs.push(run);
      return run.exited;
    });
    await Promise.all(runs.map((run) => run.stop()));
  },
  liveApi: async ({ playwright, liveServer }, use) => {
    const context = await playwright.request.newContext({ baseURL: liveServer.baseURL });
    await use(new ChatApi(context));
    await context.dispose();
  },
});

export { expect };
