// npm run report: builds the Allure report of the last run, removes its analytics, checks it and
// opens it (spec 006, amendment "No third-party scripts").
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { checkFolder, hardenReport } from './site/harden-report.ts';

const ALLURE = join('node_modules', 'allure', 'cli.js');
const RESULTS = 'allure-results';
const REPORT = 'allure-report';

function main(): void {
  execFileSync(process.execPath, [ALLURE, 'generate', RESULTS, '--clean', '--output', REPORT], { stdio: 'inherit' });
  hardenReport(REPORT);
  checkFolder(REPORT);
  // Without summary.json, `allure open` takes the folder for results, and builds and opens another
  // report in a temporary folder without saying so. That one would not be hardened.
  if (!existsSync(join(REPORT, 'summary.json'))) {
    throw new Error(`${REPORT} has no summary.json, so it is not a complete report. It is not opened.`);
  }
  process.exitCode = spawnSync(process.execPath, [ALLURE, 'open', REPORT], { stdio: 'inherit' }).status ?? 0;
}

main();
