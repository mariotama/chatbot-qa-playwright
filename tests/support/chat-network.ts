import type { Page } from '@playwright/test';
import type { ChatPage } from './chat-page.ts';

const CHAT_ROUTE = '**/api/chat';

/** What happened to one message sent from the page. */
export type PageSendResult =
  | {
      failed: false;
      /** The `message` in the request the page sent, which the page shows as the user message. */
      message: string;
      status: number;
      /** The parsed JSON, or the raw text if the response is not JSON. */
      body: unknown;
      /** The browser's own measure of the request, from its start to the end of the response. */
      durationMs: number;
    }
  | { failed: true; message: string };

function parse(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function requestMessage(postData: unknown): string {
  const message = typeof postData === 'object' && postData !== null ? (postData as Record<string, unknown>)['message'] : undefined;
  if (typeof message !== 'string') {
    throw new Error('The page sent a chat request without a message.');
  }
  return message;
}

/**
 * Keeps every chat request of the page until the returned function is called. A simulated answer
 * arrives in milliseconds, so this is how a test sees the page while it waits, with no sleep.
 * It passes the request on with `fallback`, so a fault header added by an earlier route is kept.
 */
export async function holdChatRequests(page: Page): Promise<() => void> {
  let release: () => void = () => undefined;
  const released = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(CHAT_ROUTE, async (route) => {
    await released;
    await route.fallback();
  });
  return release;
}

/** Makes every chat request of the page fail as if the server could not be reached. */
export async function failChatRequests(page: Page): Promise<void> {
  await page.route(CHAT_ROUTE, (route) => route.abort('failed'));
}

/**
 * Sends a message from the page and waits until the page has handled the outcome: a response, or a
 * request that failed. It makes no assertions.
 */
export async function sendFromPage(page: Page, chatPage: ChatPage, text: string, how: 'button' | 'enter' = 'button'): Promise<PageSendResult> {
  const requestPromise = page.waitForRequest(CHAT_ROUTE);
  const start = performance.now();
  if (how === 'enter') {
    await chatPage.sendWithEnter(text);
  } else {
    await chatPage.send(text);
  }
  const request = await requestPromise;
  const message = requestMessage(request.postDataJSON() as unknown);
  // Null when the request failed. waitForResponse would instead wait until its own time limit.
  const response = await request.response();
  let result: PageSendResult;
  if (response === null) {
    result = { failed: true, message };
  } else {
    const body = parse(await response.text());
    const measured = performance.now() - start;
    const { responseEnd } = request.timing();
    result = { failed: false, message, status: response.status(), body, durationMs: Math.round(responseEnd >= 0 ? responseEnd : measured) };
  }
  await chatPage.loadingMessage.waitFor({ state: 'hidden' });
  return result;
}
