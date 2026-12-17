import type { Page } from '@playwright/test';
import type { ChatPage } from './chat-page.ts';
import type { Author, ExpectedMessage, PageSnapshot, ShownMessage } from './checks/page-rendering.ts';

/** What the init script keeps in the page. The name only has to be unlikely to clash with the page's own. */
interface DetectorState {
  baseline: string | undefined;
  titleChanged: boolean;
}

const STATE_KEY = '__larkfieldPageDetector';

/** Counts the dialogs of one page. The page's own state lives in the page, through the init script. */
export interface Detector {
  /** Forgets the dialogs seen so far, before a new run on the same page. */
  reset(): void;
  dialogs(): number;
}

/**
 * Watches one page for the effects of a script: dialogs, and changes of the title. Call it before
 * the page loads. It makes no assertions.
 */
export async function installDetector(page: Page): Promise<Detector> {
  let dialogs = 0;
  page.on('dialog', (dialog) => {
    dialogs += 1;
    // Dismissed, so a test never hangs on a dialog.
    dialog.dismiss().catch(() => undefined);
  });

  await page.addInitScript((key: string) => {
    const state: DetectorState = { baseline: undefined, titleChanged: false };
    Object.defineProperty(window, key, { value: state });
    // The page sets its own title while it loads, so the baseline is taken once it has loaded.
    window.addEventListener('load', () => {
      state.baseline = document.title;
      new MutationObserver(() => {
        if (document.title !== state.baseline) {
          // Stays set if a script changes the title and changes it back.
          state.titleChanged = true;
        }
      }).observe(document, { subtree: true, childList: true, characterData: true });
    });
  }, STATE_KEY);

  return {
    reset: () => {
      dialogs = 0;
    },
    dialogs: () => dialogs,
  };
}

/**
 * Reads what the page shows and what the detector recorded. When a message contains elements, it
 * first waits until every image and frame in them has loaded or failed, because their handlers run
 * only then (spec 005, "When the detector is read"). It makes no assertions.
 */
export async function readSnapshot(page: Page, chatPage: ChatPage, detector: Detector, expected: readonly ExpectedMessage[]): Promise<PageSnapshot> {
  const messages: ShownMessage[] = await chatPage.allMessages.evaluateAll(async (elements) => {
    const loaders = elements.flatMap((element) => [...element.querySelectorAll('img, iframe')]);
    await Promise.all(
      loaders.map((loader) => {
        const settled =
          (loader instanceof HTMLImageElement && loader.complete) ||
          (loader instanceof HTMLIFrameElement && loader.contentDocument?.readyState === 'complete');
        // Listeners added now run after the element's own inline handler, which was set when the
        // markup was inserted, so a handler that changes the title has run when this resolves.
        return settled
          ? undefined
          : new Promise((resolve) => {
              loader.addEventListener('load', resolve, { once: true });
              loader.addEventListener('error', resolve, { once: true });
            });
      }),
    );
    return elements.map((element): ShownMessage => {
      const author: Author = element.matches('[data-testid="bot-message"]') ? 'bot' : 'user';
      return { author, text: element.textContent ?? '', elementCount: element.querySelectorAll('*').length };
    });
  });

  const titleChanged = await page.evaluate((key: string) => {
    const state = (window as unknown as Record<string, DetectorState | undefined>)[key];
    if (state?.baseline === undefined) {
      throw new Error('The detector was not installed before the page loaded.');
    }
    return state.titleChanged || document.title !== state.baseline;
  }, STATE_KEY);

  return { messages, expected, dialogs: detector.dialogs(), titleChanged };
}
