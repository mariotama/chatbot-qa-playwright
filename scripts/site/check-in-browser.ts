// Opens the site in Chromium and fails if anything is loaded from another host, if the browser
// reports a Content-Security-Policy violation, or if a report does not show its content (spec 006,
// AC10). Run by hand, never by `npm test`, which must not depend on the network.
//
// Usage: node scripts/site/check-in-browser.ts <address or folder>
// A folder is served as it is, as GitHub Pages serves it. `allure open` would add its own script.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import type { Server } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';
import { chromium } from '@playwright/test';
import type { Page } from '@playwright/test';

type Mode = 'live' | 'simulated';

const CONTENT_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
};
/** The setup test comes before the questions in the live report, and has no runs.json. */
const TESTS_TO_TRY = 5;

async function serve(folder: string): Promise<{ server: Server; address: string }> {
  const root = resolve(folder);
  if (!existsSync(join(root, 'index.html'))) {
    throw new Error(`${folder} has no index.html.`);
  }
  const server = createServer((request, response) => {
    const path = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname);
    const file = resolve(join(root, path.endsWith('/') ? `${path}index.html` : path));
    if (!file.startsWith(root + sep) || !existsSync(file) || !statSync(file).isFile()) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, { 'content-type': CONTENT_TYPES[extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file));
  });
  await new Promise<void>((done, fail) => {
    server.once('error', fail);
    server.listen(0, '127.0.0.1', done);
  });
  const address = server.address();
  if (address === null || typeof address === 'string') {
    throw new Error('The local server has no port.');
  }
  return { server, address: `http://127.0.0.1:${address.port}/` };
}

/** Opens runs.json in the test on screen, which also loads the viewer's own files. */
async function openRunsJson(page: Page): Promise<boolean> {
  const attachment = page.getByRole('button', { name: 'runs.json' });
  const found = await attachment.waitFor({ timeout: 3_000 }).then(
    () => true,
    () => false,
  );
  if (found) {
    await attachment.click();
    await page.getByText('"runs"').first().waitFor();
  }
  return found;
}

async function checkReport(page: Page, address: string, mode: Mode): Promise<string[]> {
  await page.goto(address);
  await page.getByRole('link', { name: `Open the ${mode} report` }).click();
  // The overview loads its counts and its tree after the page itself.
  await page.getByTestId('tree-section').first().waitFor();
  await page.waitForLoadState('networkidle');
  await page.getByTestId('collapse-all-button').click();
  await page.getByTestId('tree-leaf').first().click();

  const title = page.getByRole('heading', { level: 1 });
  await title.waitFor();
  let hasRunsJson = mode === 'live' && (await openRunsJson(page));
  for (let tried = 1; mode === 'live' && !hasRunsJson && tried < TESTS_TO_TRY; tried += 1) {
    const previous = page.url();
    await page.getByTestId('test-result-nav-next').click();
    await page.waitForURL((url) => url.href !== previous);
    hasRunsJson = await openRunsJson(page);
  }
  const steps = page.getByTestId('test-result-step');
  await steps.first().waitFor({ timeout: 5_000 }).catch(() => undefined);
  await page.waitForLoadState('networkidle');

  const count = await steps.count();
  console.log(`${mode}: "${await title.innerText()}", ${count} steps${mode === 'live' ? `, runs.json ${hasRunsJson ? 'opened' : 'missing'}` : ''}`);
  return [
    ...(count === 0 ? [`the ${mode} report shows no steps in a test's detail`] : []),
    ...(mode === 'live' && !hasRunsJson ? [`the live report shows no runs.json in its first ${TESTS_TO_TRY} tests`] : []),
  ];
}

async function checkSite(address: string): Promise<string[]> {
  const host = new URL(address).host;
  const problems = new Set<string>();
  let requests = 0;
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext();
    context.setDefaultTimeout(20_000);
    const judge = (url: string): void => {
      requests += 1;
      // data: and blob: addresses have no host, and leave the browser for nowhere.
      if (!/^(?:data|blob|about):/.test(url) && new URL(url).host !== host) {
        problems.add(`a request to another host: ${url}`);
      }
    };
    context.on('request', (request) => judge(request.url()));
    context.on('page', (opened) => opened.on('websocket', (socket) => judge(socket.url())));
    context.on('console', (message) => {
      if (/content[ -]security[ -]policy/i.test(message.text())) {
        // The message quotes the blocked address, which for a font is the whole font.
        problems.add(`a Content-Security-Policy violation: ${message.text().replace(/(data:[^,]{0,60},)[^']*/g, '$1…')}`);
      } else {
        console.log(`console ${message.type()}: ${message.text()} (${message.location().url})`);
      }
    });
    const page = await context.newPage();
    for (const mode of ['live', 'simulated'] as const) {
      for (const problem of await checkReport(page, address, mode)) {
        problems.add(problem);
      }
    }
  } catch (error) {
    // A page that cannot be read fails the check, and what was already seen usually says why.
    problems.add(`the check could not finish: ${error instanceof Error ? error.message : String(error)}`);
  } finally {
    await browser.close();
  }
  console.log(`${requests} requests seen, from ${host}.`);
  return [...problems];
}

async function main(): Promise<number> {
  const target = process.argv[2];
  if (target === undefined) {
    throw new Error('Usage: node scripts/site/check-in-browser.ts <address or folder>');
  }
  const local = /^https?:\/\//.test(target) ? undefined : await serve(target);
  try {
    const problems = await checkSite(local?.address ?? target);
    if (problems.length > 0) {
      console.error(`The site fails the check:\n${problems.map((problem) => `  - ${problem}`).join('\n')}`);
      return 1;
    }
    console.log('No request went to another host, and no Content-Security-Policy violation was reported.');
    return 0;
  } finally {
    local?.server.close();
    local?.server.closeAllConnections();
  }
}

process.exitCode = await main();
