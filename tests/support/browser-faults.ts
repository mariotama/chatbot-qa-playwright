import type { Page } from '@playwright/test';

/**
 * Adds the fault header to every chat request the page sends. The page never sends it by itself.
 * A route belongs to one page and each test has its own page, so the fault cannot reach another test.
 */
export async function addFaultHeader(page: Page, fault: string): Promise<void> {
  await page.route('**/api/chat', (route) =>
    route.continue({ headers: { ...route.request().headers(), 'x-simulated-fault': fault } }),
  );
}
