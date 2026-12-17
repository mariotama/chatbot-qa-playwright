import { appendFileSync } from 'node:fs';
import type { FullResult, Reporter, Suite, TestCase, TestResult } from '@playwright/test/reporter';
import { GEMINI_GENERATION_CONFIG, GEMINI_SAFETY_SETTINGS } from '../../app/shared/gemini-settings.ts';
import { requestsPerMinute, runsPerQuestion } from './live-settings.ts';
import { casesOf, pageQuestionList, repeatedQuestions } from './repeated-cases.ts';
import type { Property, RepeatedCase } from './repeated-cases.ts';
import { runMode } from './run-mode.ts';
import type { Verdict } from './verdict.ts';

const REPEATED_PROJECT = 'repeated';
const PROPERTIES: readonly Property[] = ['P1', 'P2', 'P3', 'P4', 'P5', 'P6'];
const VERDICTS: readonly Verdict[] = ['passed', 'failed', 'inconclusive'];

export interface Annotation {
  type: string;
  description?: string;
}

/** A case that did not pass, with what happened to it. */
export interface CaseLine extends RepeatedCase {
  result: Exclude<Verdict, 'passed'> | 'not run';
}

export interface Summary {
  passed: number;
  failed: number;
  inconclusive: number;
  /** Cases of questions in the run that got no verdict, for example after the time limit or an interruption. */
  notRun: number;
  /** Questions in the run. */
  questions: number;
  /** Questions a filter such as --grep left out of the run. Their cases are not counted at all. */
  leftOut: string[];
  notPassed: CaseLine[];
}

function readCase(annotation: Annotation): { property: Property; verdict: Verdict } | undefined {
  const [property, verdict] = (annotation.description ?? '').split(' ');
  const knownProperty = PROPERTIES.find((candidate) => candidate === property);
  const knownVerdict = VERDICTS.find((candidate) => candidate === verdict);
  if (annotation.type !== 'case' || knownProperty === undefined || knownVerdict === undefined) {
    return undefined;
  }
  return { property: knownProperty, verdict: knownVerdict };
}

/**
 * Counts every case of the suite. `annotations` has one entry per question in the run, with the
 * annotations of its last result; a question with no entry was left out by a filter. A case of a
 * question in the run without a `case` annotation did not run, and is never counted as passed.
 */
export function summarise(cases: readonly RepeatedCase[], annotations: ReadonlyMap<string, readonly Annotation[]>): Summary {
  const summary: Summary = { passed: 0, failed: 0, inconclusive: 0, notRun: 0, questions: annotations.size, leftOut: [], notPassed: [] };

  for (const repeatedCase of cases) {
    const questionAnnotations = annotations.get(repeatedCase.question);
    if (questionAnnotations === undefined) {
      if (!summary.leftOut.includes(repeatedCase.question)) {
        summary.leftOut.push(repeatedCase.question);
      }
      continue;
    }
    const verdict = questionAnnotations.map(readCase).find((found) => found?.property === repeatedCase.property)?.verdict;
    if (verdict === undefined) {
      summary.notRun += 1;
      summary.notPassed.push({ ...repeatedCase, result: 'not run' });
    } else {
      summary[verdict] += 1;
      if (verdict !== 'passed') {
        summary.notPassed.push({ ...repeatedCase, result: verdict });
      }
    }
  }
  return summary;
}

/** The value below which 95 % of the times fall, by the nearest-rank method. */
export function percentile95(times: readonly number[]): number | undefined {
  const sorted = [...times].sort((a, b) => a - b);
  return sorted[Math.ceil(0.95 * sorted.length) - 1];
}

function field(value: unknown, name: string): unknown {
  return typeof value === 'object' && value !== null ? new Map(Object.entries(value)).get(name) : undefined;
}

/**
 * The answer times of the complete runs in a parsed `runs.json`. Quota and provider errors come back
 * fast, so counting them would pull down the 95th percentile used to review the 15 second limit,
 * while a 504 at the limit is complete and stays in.
 */
export function answerTimes(runsJson: unknown): number[] {
  const runs = field(runsJson, 'runs');
  if (!Array.isArray(runs)) {
    return [];
  }
  return runs.flatMap((run: unknown) => {
    const time = field(run, 'durationMs');
    return field(run, 'complete') === true && typeof time === 'number' ? [time] : [];
  });
}

/**
 * The answer times the report summarises, from each question's times. The page group is left out:
 * these times review the 15 second limit, which the API runs measure from the client, while a page
 * run is measured by the browser (plan 005).
 */
export function reportedTimes(timesByQuestion: ReadonlyMap<string, readonly number[]>, pageTitles: ReadonlySet<string>): number[] {
  return [...timesByQuestion].flatMap(([title, times]) => (pageTitles.has(title) ? [] : times));
}

const PAGE_TITLES: ReadonlySet<string> = new Set(pageQuestionList.map(({ title }) => title));

function readTimes(result: TestResult): number[] {
  const body = result.attachments.find(({ name }) => name === 'runs.json')?.body;
  return body === undefined ? [] : answerTimes(JSON.parse(body.toString('utf8')));
}

function projectOf(test: TestCase): string | undefined {
  return test.parent.project()?.name;
}

/**
 * Prints the counts of the repeated suite, its metadata and every case that did not pass. In
 * GitHub Actions it also writes them to the job summary, and warns when a case is inconclusive.
 */
export default class RepeatedReporter implements Reporter {
  private readonly annotations = new Map<string, readonly Annotation[]>();
  private readonly times = new Map<string, number[]>();
  private model: string | undefined;

  onBegin(_config: unknown, suite: Suite): void {
    for (const test of suite.allTests()) {
      if (projectOf(test) === REPEATED_PROJECT) {
        this.annotations.set(test.title, []);
      }
    }
  }

  onTestEnd(test: TestCase, result: TestResult): void {
    if (projectOf(test) === REPEATED_PROJECT) {
      // A retry replaces the earlier result, so the last one decides.
      this.annotations.set(test.title, result.annotations);
      this.times.set(test.title, readTimes(result));
    }
    const model = result.annotations.find(({ type }) => type === 'model')?.description;
    if (model !== undefined) {
      this.model = model;
    }
  }

  onEnd(result: FullResult): void {
    if (this.annotations.size === 0) {
      return;
    }
    const summary = summarise(casesOf(repeatedQuestions), this.annotations);
    const text = this.format(summary, result);
    process.stdout.write(`\n${text}\n`);

    const stepSummary = process.env['GITHUB_STEP_SUMMARY'];
    if (stepSummary) {
      appendFileSync(stepSummary, `## Repeated suite\n\n\`\`\`text\n${text}\n\`\`\`\n`);
    }
    if (process.env['GITHUB_ACTIONS'] && summary.inconclusive > 0) {
      process.stdout.write(`::warning::${summary.inconclusive} cases are inconclusive: quota or provider errors left runs incomplete.\n`);
    }
  }

  private format(summary: Summary, result: FullResult): string {
    const times = reportedTimes(this.times, PAGE_TITLES);
    const slowest = times.length > 0 ? Math.max(...times) : undefined;
    const p95 = percentile95(times);
    const lines = [
      `Mode: ${runMode}. Date: ${new Date().toISOString().slice(0, 10)}. Runs per question: ${runsPerQuestion()}.`,
      ...(runMode === 'live'
        ? [
            `Model: ${this.model ?? 'not reported'}. Requests per minute: ${requestsPerMinute()}.`,
            `Generation settings: ${JSON.stringify(GEMINI_GENERATION_CONFIG)}. Safety: ${JSON.stringify(GEMINI_SAFETY_SETTINGS)}.`,
          ]
        : []),
      `Cases: ${summary.passed} passed, ${summary.failed} failed, ${summary.inconclusive} inconclusive, in ${summary.questions} questions.`,
      // The HTML report hides skipped tests from its default view.
      ...(summary.inconclusive > 0 ? ['In the HTML report, questions with an inconclusive case are under the "Skipped" filter.'] : []),
      ...(summary.notRun > 0 ? [`Cases that did not run: ${summary.notRun}. The run ended as ${result.status}.`] : []),
      ...(summary.leftOut.length > 0 ? [`Questions left out by a filter: ${summary.leftOut.length}.`, ...summary.leftOut.map((title) => `  - ${title}`)] : []),
      `Answer times of complete runs: slowest ${slowest ?? '-'} ms, 95th percentile ${p95 ?? '-'} ms.`,
      ...(summary.notPassed.length > 0
        ? ['Cases that did not pass:', ...summary.notPassed.map(({ question, property, result: caseResult }) => `  - ${property} ${caseResult}: ${question}`)]
        : []),
    ];
    return lines.join('\n');
  }

  printsToStdio(): boolean {
    return false;
  }
}
