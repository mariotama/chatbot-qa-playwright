import { expect, test as base } from '@playwright/test';
import { ChatApi } from './chat-api.ts';
import { ChatPage } from './chat-page.ts';

interface Fixtures {
  chatApi: ChatApi;
  chatPage: ChatPage;
}

export const test = base.extend<Fixtures>({
  chatApi: async ({ request }, use) => {
    await use(new ChatApi(request));
  },
  chatPage: async ({ page }, use) => {
    await use(new ChatPage(page));
  },
});

export { expect };
