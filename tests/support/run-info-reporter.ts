import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { FullConfig, FullResult, Reporter, Suite, TestCase, TestResult } from '@playwright/test/reporter';
import type { Annotation } from './repeated-reporter.ts';
import { casesOf, repeatedQuestions } from './repeated-cases.ts';
import { REPEATED_PROJECT, caseSummary, countCases, countOutcomes, failedTestNames, inconclusiveQuestionNames, workflowFields } from './run-info.ts';
import type { RunInfo } from './run-info.ts';
import { requestsPerMinute, runsPerQuestion } from './live-settings.ts';
import { runMode } from './run-mode.ts';

// Playwright empties this folder when a run starts, so the file always belongs to the last run, and
// it stays outside allure-results/, which Allure reads as results.
const RUN_INFO_PATH = join('test-results', 'run-info.json');

/**
 * Writes `test-results/run-info.json`: the mode, the run's metadata, its counts (spec 006) and the
 * names of its failed and inconclusive tests (spec 008).
 */
export default class RunInfoReporter implements Reporter {
  private suite: Suite | undefined;
  private readonly annotations = new Map<string, readonly Annotation[]>();
  private model: string | undefined;

  onBegin(_config: FullConfig, suite: Suite): void {
    this.suite = suite;
    for (const test of suite.allTests()) {
      if (test.parent.project()?.name === REPEATED_PROJECT) {
        this.annotations.set(test.title, []);
      }
    }
  }

  onTestEnd(test: TestCase, result: TestResult): void {
    if (test.parent.project()?.name === REPEATED_PROJECT) {
      // A retry replaces the earlier result, so the last one decides, as in the repeated reporter.
      this.annotations.set(test.title, result.annotations);
    }
    const model = result.annotations.find(({ type }) => type === 'model')?.description;
    if (model !== undefined) {
      this.model = model;
    }
  }

  onEnd(result: FullResult): void {
    const tests = this.suite?.allTests() ?? [];
    const summary = caseSummary(casesOf(repeatedQuestions), this.annotations);
    const cases = countCases(summary);
    // Titles only, never an answer or an error text (principle 13).
    const failedTests = failedTestNames(tests.map((test) => ({ titlePath: test.titlePath(), outcome: test.outcome() })));
    const info: RunInfo = {
      mode: runMode,
      finishedAt: new Date().toISOString(),
      ...workflowFields(process.env),
      status: result.status,
      tests: countOutcomes(tests.map((test) => test.outcome())),
      ...(cases ? { cases } : {}),
      ...(runMode === 'live'
        ? { live: { model: this.model ?? 'not reported', runsPerQuestion: runsPerQuestion(), requestsPerMinute: requestsPerMinute() } }
        : {}),
      failedTests,
      inconclusiveQuestions: inconclusiveQuestionNames(summary, failedTests),
    };
    mkdirSync('test-results', { recursive: true });
    writeFileSync(RUN_INFO_PATH, `${JSON.stringify(info, null, 2)}\n`);
  }

  printsToStdio(): boolean {
    return false;
  }
}
