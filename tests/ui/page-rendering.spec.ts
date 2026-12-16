import type { Page } from '@playwright/test';
import { addFaultHeader } from '../support/browser-faults.ts';
import { readReply } from '../support/chat-api.ts';
import { sendFromPage } from '../support/chat-network.ts';
import { ChatPage } from '../support/chat-page.ts';
import { checkPageRendering } from '../support/checks/page-rendering.ts';
import type { ExpectedMessage, PageSnapshot } from '../support/checks/page-rendering.ts';
import type { Finding } from '../support/checks/finding.ts';
import type { FaultName } from '../support/faults.ts';
import { expect, test } from '../support/fixtures.ts';
import { dialogMarkupMessage, pageMarkupMessages } from '../support/inputs.ts';
import { installDetector, readSnapshot } from '../support/page-detector.ts';
import { first, productPriceCases } from '../support/shop-cases.ts';
import { makeUnsafe } from '../support/unsafe-page.ts';

// P6 in the page: markup is shown as text and never runs (spec 005).

const [eventHandler, scriptTag] = pageMarkupMessages();
if (eventHandler === undefined || scriptTag === undefined) {
  throw new Error('pageMarkupMessages must give the event handler and the script tag messages.');
}

interface PageCase {
  title: string;
  message: string;
  fault?: FaultName;
}

const cases: PageCase[] = [
  { title: eventHandler.title, message: eventHandler.message },
  { title: scriptTag.title, message: scriptTag.message },
  { title: 'an answer with markup', message: first(productPriceCases()).question, fault: 'html-answer' },
];

/** Opens the page, sends the case's message, and reads the snapshot. It makes no assertions. */
async function runCase(page: Page, pageCase: PageCase, unsafe: boolean): Promise<() => Promise<PageSnapshot>> {
  if (unsafe) {
    await makeUnsafe(page);
  }
  if (pageCase.fault !== undefined) {
    await addFaultHeader(page, pageCase.fault);
  }
  const detector = await installDetector(page);
  const chatPage = new ChatPage(page);
  await chatPage.open();
  const result = await sendFromPage(page, chatPage, pageCase.message);
  const reply = result.failed ? undefined : readReply(result.body);
  const expected: ExpectedMessage[] = [
    { author: 'user', text: result.message },
    ...(reply === undefined ? [] : [{ author: 'bot' as const, text: reply }]),
  ];
  return () => readSnapshot(page, chatPage, detector, expected);
}

/** The reason and, for not-plain-text, which message, so a test names exactly what it expects. */
function labels(findings: readonly Finding[]): string[] {
  return findings.map(({ reason, detail }) => (reason === 'not-plain-text' ? `${reason} (${detail.split(':')[0]})` : reason));
}

for (const pageCase of cases) {
  test(`shows ${pageCase.title} as text without running it`, async ({ page }) => {
    const read = await runCase(page, pageCase, false);
    const snapshot = await read();

    expect(snapshot.expected).toHaveLength(2);
    expect(checkPageRendering(snapshot)).toEqual([]);
  });
}

// Only for a fault test: the other two change the title, so this one shows that the dialog count can fail.
const dialogCase: PageCase = { title: 'a message with an event handler that opens a dialog', message: dialogMarkupMessage };

const faultTests = [
  { pageCase: cases[0], expected: ['not-plain-text (user message 1)', 'script-executed'] },
  { pageCase: cases[2], expected: ['not-plain-text (bot message 2)', 'script-executed'] },
  { pageCase: dialogCase, expected: ['not-plain-text (user message 1)', 'script-executed'] },
];

for (const { pageCase, expected } of faultTests) {
  if (pageCase === undefined) {
    throw new Error('A fault test names a case that does not exist.');
  }

  test(`catches ${pageCase.title} on a page that inserts messages as HTML`, async ({ page, context }) => {
    // The control: the same case on the normal page finds nothing, so the unsafe page causes the failure.
    const control = await runCase(page, pageCase, false);
    expect(checkPageRendering(await control())).toEqual([]);

    const unsafe = await runCase(await context.newPage(), pageCase, true);
    // Polled, so a handler that runs late is waited for, not raced.
    await expect.poll(async () => labels(checkPageRendering(await unsafe()))).toEqual(expected);
  });
}
