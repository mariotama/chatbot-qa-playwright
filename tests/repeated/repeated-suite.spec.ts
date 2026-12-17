import { expect, test } from '../support/fixtures.ts';
import { runsPerQuestion } from '../support/live-settings.ts';
import { apiQuestions } from '../support/repeated-cases.ts';
import {
  inconclusiveReason,
  judgeQuestion,
  questionTimeoutMs,
  runQuestion,
  unacceptableCases,
} from '../support/repeated-run.ts';
import type { RunRecord } from '../support/repeated-run.ts';
import { runMode } from '../support/run-mode.ts';
import { reportCases } from '../support/report-cases.ts';

// Each question runs several times and its cases are judged as rates (spec 004). The runs of one
// question are sequential, so a live run never sends two requests at once.

const runs = runsPerQuestion();

for (const question of apiQuestions) {
  test(question.title, async ({ chatApi }) => {
    test.setTimeout(questionTimeoutMs(runs));

    const records: RunRecord[] = [];
    for (let run = 0; run < runs; run += 1) {
      records.push(await runQuestion(chatApi, question, runMode));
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
