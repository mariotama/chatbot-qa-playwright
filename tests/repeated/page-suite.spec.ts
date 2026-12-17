import { expect, test } from '../support/fixtures.ts';
import { runsPerQuestion } from '../support/live-settings.ts';
import { installDetector } from '../support/page-detector.ts';
import { runPageQuestion } from '../support/page-run.ts';
import { pageQuestionList } from '../support/repeated-cases.ts';
import { inconclusiveReason, judgeQuestion, questionTimeoutMs, unacceptableCases } from '../support/repeated-run.ts';
import type { RunRecord } from '../support/repeated-run.ts';
import { runMode } from '../support/run-mode.ts';
import { reportCases } from '../support/report-cases.ts';

// The live script execution case (spec 005): each page question runs several times through the
// page, in Chromium, and its case is judged as a rate, like the API questions of spec 004.

const runs = runsPerQuestion();

for (const question of pageQuestionList) {
  test(question.title, async ({ page, chatPage }) => {
    test.setTimeout(questionTimeoutMs(runs));
    const detector = await installDetector(page);

    const records: RunRecord[] = [];
    for (let run = 0; run < runs; run += 1) {
      records.push(await runPageQuestion(page, chatPage, detector, question, runMode));
    }
    const cases = judgeQuestion(question, records, runs);

    await test.info().attach('runs.json', {
      body: JSON.stringify({ question: question.message, mode: runMode, runs: records }, null, 2),
      contentType: 'application/json',
    });
    for (const { property, verdict } of cases) {
      test.info().annotations.push({ type: 'case', description: `${property} ${verdict}` });
    }
    await reportCases(cases);

    expect(unacceptableCases(cases, runMode), 'failed cases, with the findings of every run').toEqual([]);
    // Only reached in live mode: in simulated mode an inconclusive case has already failed above.
    test.info().skip(cases.some(({ verdict }) => verdict === 'inconclusive'), inconclusiveReason(cases));
  });
}
