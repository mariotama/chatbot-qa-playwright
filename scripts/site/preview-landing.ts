// Writes the four fixed examples of the landing page, and optionally a page with a real run, as HTML
// and screenshots in light, dark and 320 px wide (spec 008). Run by hand, never by `npm test`.
//
// Usage: node scripts/site/preview-landing.ts [run-info.json]
// The output goes to site-preview/, which git ignores, so no screenshot reaches the repository.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';
import { readRunInfo } from '../run-info-file.ts';
import { EXAMPLE_NAMES, LANDING_EXAMPLES } from './landing-examples.ts';
import { renderLandingPage } from './landing-page.ts';
import type { LandingPage } from './landing-page.ts';

const OUTPUT = 'site-preview';

const VIEWS = [
  { name: 'light', width: 1280, colorScheme: 'light' },
  { name: 'dark', width: 1280, colorScheme: 'dark' },
  { name: '320', width: 320, colorScheme: 'light' },
] as const;

/** The first example, with the given run in the block of its mode. */
function pageWithRun(path: string): LandingPage {
  const info = readRunInfo(path);
  const example = LANDING_EXAMPLES['all-passed'];
  return { ...example, [info.mode]: { info, reportPath: `${info.mode}/` } };
}

async function main(): Promise<number> {
  const runInfoPath = process.argv[2];
  const pages: [string, LandingPage][] = [
    ...EXAMPLE_NAMES.map((name): [string, LandingPage] => [name, LANDING_EXAMPLES[name]]),
    ...(runInfoPath === undefined ? [] : [['run-info', pageWithRun(runInfoPath)] satisfies [string, LandingPage]]),
  ];
  rmSync(OUTPUT, { recursive: true, force: true });
  mkdirSync(OUTPUT, { recursive: true });

  const problems: string[] = [];
  const browser = await chromium.launch();
  try {
    for (const [name, page] of pages) {
      const file = resolve(join(OUTPUT, `${name}.html`));
      writeFileSync(file, renderLandingPage(page));
      const address = pathToFileURL(file).href;
      for (const view of VIEWS) {
        // Loaded from its file, so the browser applies the page's own Content-Security-Policy.
        const context = await browser.newContext({ viewport: { width: view.width, height: 800 }, colorScheme: view.colorScheme });
        context.on('request', (request) => {
          if (request.url() !== address && !/^data:/.test(request.url())) {
            problems.push(`${name} (${view.name}): a request to ${request.url()}`);
          }
        });
        context.on('console', (message) => {
          if (/content[ -]security[ -]policy/i.test(message.text())) {
            problems.push(`${name} (${view.name}): a Content-Security-Policy violation: ${message.text()}`);
          }
        });
        const tab = await context.newPage();
        await tab.goto(address);
        await tab.screenshot({ path: join(OUTPUT, `${name}-${view.name}.png`), fullPage: true });
        await context.close();
      }
    }
  } finally {
    await browser.close();
  }
  if (problems.length > 0) {
    console.error(`The preview found problems:\n${problems.map((problem) => `  - ${problem}`).join('\n')}`);
    return 1;
  }
  console.log(`Wrote ${pages.length} pages and ${pages.length * VIEWS.length} screenshots to ${resolve(OUTPUT)}.`);
  return 0;
}

process.exitCode = await main();
