import type { Page } from '@playwright/test';

/**
 * Makes one page insert its messages as HTML instead of text, for the fault tests of the page
 * checks (principle 5). Nothing in the application changes, and other pages are not affected.
 *
 * The page sets a message's test id before its text, so redefining the `textContent` setter of
 * paragraphs catches every message. If the page ever inserts text another way, the fault tests stop
 * finding their reasons and fail, which is the sign to update this helper.
 */
export async function makeUnsafe(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const original = Object.getOwnPropertyDescriptor(Node.prototype, 'textContent');
    const get = original?.get;
    const set = original?.set;
    if (get === undefined || set === undefined) {
      throw new Error('This browser has no textContent accessor to replace.');
    }
    Object.defineProperty(HTMLParagraphElement.prototype, 'textContent', {
      configurable: true,
      get(this: HTMLParagraphElement) {
        return get.call(this);
      },
      set(this: HTMLParagraphElement, value: string) {
        if (this.dataset['testid']?.endsWith('-message') === true) {
          this.innerHTML = value;
        } else {
          set.call(this, value);
        }
      },
    });
  });
}
