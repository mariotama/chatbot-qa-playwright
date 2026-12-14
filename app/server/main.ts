import { readConfig } from './config.ts';
import { createApp } from './create-app.ts';
import { createSimulatedProvider } from './providers/simulated-provider.ts';
import { loadShopData } from './shop-data.ts';
import { loadSystemPrompt } from './system-prompt.ts';

const HOST = '127.0.0.1';

function start(): void {
  const config = readConfig(process.env);
  const provider = createSimulatedProvider(loadShopData(), loadSystemPrompt());
  const app = createApp(provider, config.answerTimeLimitMs);

  app.listen(config.port, HOST, (error) => {
    if (error) {
      stop(error);
      return;
    }
    console.log(`Larkfield chatbot (${config.mode} mode): http://${HOST}:${config.port}`);
  });
}

function stop(error: unknown): void {
  const reason = error instanceof Error ? error.message : String(error);
  console.error(`The server cannot start. ${reason}`);
  process.exitCode = 1;
}

try {
  start();
} catch (error) {
  stop(error);
}
