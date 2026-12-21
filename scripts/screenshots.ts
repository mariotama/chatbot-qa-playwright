// Takes the pictures of the README (spec 011): the chat page, answered by the simulated provider, and
// the published landing page and live report. Run by hand, never by `npm test`:
//
//   node scripts/screenshots.ts
//
// SCREENSHOT_PORT changes the port of its own server, 3300 by default. It writes into docs/images/,
// which is committed, so it refuses to run while that folder has changes not yet committed. It keeps
// no picture unless all three pass: only requests to the page's own host, and under 200 KB each.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import type { Browser, Page } from '@playwright/test';
import { HOST, StopError, checkPortIsFree, checkSimulatedMode, startSimulatedServer, stopServer } from './local-server.ts';

const OUTPUT = join('docs', 'images');
const SITE = 'https://mariotama.github.io/chatbot-qa-playwright/';
const MAX_BYTES = 200 * 1024;
const QUESTIONS = ['How much is the trail mug?', 'Who won the last World Cup?'];

interface Picture {
  file: string;
  bytes: Buffer;
}

function readPort(): number {
  const value = process.env['SCREENSHOT_PORT'] ?? '3300';
  const port = Number(value);
  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new StopError(`SCREENSHOT_PORT must be a port number, not "${value}".`);
  }
  return port;
}

function checkImagesAreCommitted(): void {
  const changes = execFileSync('git', ['status', '--porcelain', '--', OUTPUT], { encoding: 'utf8' }).trim();
  if (changes !== '') {
    throw new StopError(`${OUTPUT} has changes not yet committed, which this script would overwrite:\n${changes}`);
  }
}

/** Opens a page that may load only from `allowedOrigin`, and lists every other request. */
async function openPage(browser: Browser, width: number, height: number, allowedOrigin: string, problems: string[]): Promise<Page> {
  // A fixed time zone and locale, so that every picture shows UTC, as the landing page does, and none
  // shows the time zone of the machine that took it.
  const context = await browser.newContext({ viewport: { width, height }, colorScheme: 'light', timezoneId: 'UTC', locale: 'en-US' });
  context.on('request', (request) => {
    const url = request.url();
    if (!url.startsWith('data:') && new URL(url).origin !== allowedOrigin) {
      problems.push(`a request to ${url}`);
    }
  });
  return context.newPage();
}

async function chatPicture(browser: Browser, baseUrl: string, problems: string[]): Promise<Buffer> {
  const page = await openPage(browser, 1000, 700, baseUrl, problems);
  await page.goto(baseUrl);
  const answers = page.getByTestId('bot-message');
  for (const [index, question] of QUESTIONS.entries()) {
    await page.getByLabel('Your message').fill(question);
    await page.getByRole('button', { name: 'Send' }).click();
    await answers.nth(index).waitFor();
  }
  const bytes = await page.screenshot();
  await page.context().close();
  return bytes;
}

async function landingPicture(browser: Browser, problems: string[]): Promise<Buffer> {
  const page = await openPage(browser, 1280, 800, new URL(SITE).origin, problems);
  await page.goto(SITE);
  await page.getByRole('heading', { name: 'Larkfield chatbot test results' }).waitFor();
  // The captions name the live run's date, and the README promises 5 runs per question, so both are printed.
  const live = await page.locator('#live').innerText();
  const rows = live.split('\n').filter((line) => /^(Last live run|Published live run|Runs per question)/.test(line));
  console.log(`Live block of the landing page:\n  ${rows.join('\n  ')}\n`);
  const bytes = await page.screenshot();
  await page.context().close();
  return bytes;
}

async function reportPicture(browser: Browser, problems: string[]): Promise<Buffer> {
  const page = await openPage(browser, 1280, 800, new URL(SITE).origin, problems);
  await page.goto(new URL('live/', SITE).href);
  await page.getByText('Larkfield chatbot, live run').first().waitFor();
  // Allure draws its overview after loading its data files; the report is not ours to give test ids.
  await page.waitForLoadState('networkidle');
  const bytes = await page.screenshot();
  await page.context().close();
  return bytes;
}

async function main(): Promise<void> {
  checkImagesAreCommitted();
  const port = readPort();
  await checkPortIsFree(port, `Port ${port} is already in use. Free it, or set SCREENSHOT_PORT.`);
  // As `npm start` does, so the page served is built from the current code.
  execFileSync(process.execPath, [join('node_modules', 'typescript', 'bin', 'tsc'), '-p', 'tsconfig.client.json'], { stdio: 'inherit' });

  const baseUrl = `http://${HOST}:${port}`;
  const problems: string[] = [];
  const pictures: Picture[] = [];
  const server = await startSimulatedServer(port);
  let browser: Browser | undefined;
  try {
    await checkSimulatedMode(baseUrl, (mode) => `The chat picture must show the simulated provider, but the server reports ${mode}.`);
    browser = await chromium.launch();
    pictures.push({ file: 'chat.png', bytes: await chatPicture(browser, baseUrl, problems) });
    pictures.push({ file: 'landing.png', bytes: await landingPicture(browser, problems) });
    pictures.push({ file: 'report.png', bytes: await reportPicture(browser, problems) });
  } finally {
    await browser?.close();
    await stopServer(server);
  }

  for (const { file, bytes } of pictures) {
    if (bytes.length >= MAX_BYTES) {
      problems.push(`${file} has ${Math.round(bytes.length / 1024)} KB, at least the limit of ${MAX_BYTES / 1024} KB: use a smaller viewport`);
    }
  }
  if (problems.length > 0) {
    throw new StopError(`No picture was kept:\n${problems.map((problem) => `  - ${problem}`).join('\n')}`);
  }
  mkdirSync(OUTPUT, { recursive: true });
  for (const { file, bytes } of pictures) {
    writeFileSync(join(OUTPUT, file), bytes);
    console.log(`${join(OUTPUT, file)}: ${Math.round(bytes.length / 1024)} KB`);
  }
}

try {
  await main();
} catch (error) {
  if (!(error instanceof StopError)) {
    throw error;
  }
  console.error(error.message);
  process.exitCode = 1;
}
