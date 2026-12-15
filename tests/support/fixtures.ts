import { expect, test as base } from '@playwright/test';
import { ChatApi } from './chat-api.ts';

interface Fixtures {
  chatApi: ChatApi;
}

export const test = base.extend<Fixtures>({
  chatApi: async ({ request }, use) => {
    await use(new ChatApi(request));
  },
});

export { expect };
