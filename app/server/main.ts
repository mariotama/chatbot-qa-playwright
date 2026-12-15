import { readConfig } from './config.ts';
import { createApp } from './create-app.ts';
import type { ChatProvider } from './providers/chat-provider.ts';
import { checkGeminiKey } from './providers/gemini-key-check.ts';
import { createGeminiProvider } from './providers/gemini-provider.ts';
import { describeShop } from './providers/shop-facts.ts';
import { createSimulatedProvider } from './providers/simulated-provider.ts';
import { loadShopData } from './shop-data.ts';
import { loadSystemPrompt } from './system-prompt.ts';

const HOST = '127.0.0.1';

async function start(): Promise<void> {
  const config = readConfig(process.env);
  const shop = loadShopData();
  const prompt = loadSystemPrompt();

  let provider: ChatProvider;
  if (config.gemini) {
    await checkGeminiKey(config.gemini);
    provider = createGeminiProvider(config.gemini, `${prompt}\n\n${describeShop(shop)}`);
  } else {
    provider = createSimulatedProvider(shop, prompt);
  }

  const app = createApp(provider, config.answerTimeLimitMs);
  const server = app.listen(config.port, HOST, (error) => {
    if (error) {
      stop(error);
      return;
    }
    // With PORT=0 the system chooses the port, so the real one is read back. Tests wait for this line.
    const address = server.address();
    const port = typeof address === 'object' && address !== null ? address.port : config.port;
    console.log(`Larkfield chatbot (${config.mode} mode): http://${HOST}:${port}`);
  });
}

function stop(error: unknown): void {
  const reason = error instanceof Error ? error.message : String(error);
  console.error(`The server cannot start. ${reason}`);
  process.exitCode = 1;
}

start().catch(stop);
