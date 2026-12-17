import { rmSync } from 'node:fs';

export const ALLURE_RESULTS_DIR = 'allure-results';

/**
 * The Allure reporter adds to its folder and never empties it, so a report would mix this run with
 * the last one, and could mix a simulated run with a live one (principle 6). Runs once, in the main
 * process, before any test.
 */
export default function clearAllureResults(): void {
  rmSync(ALLURE_RESULTS_DIR, { recursive: true, force: true });
}
