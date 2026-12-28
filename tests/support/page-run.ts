import type { Page } from '@playwright/test';
import type { ChatMode } from '../../app/shared/api-contract.ts';
import { readErrorCode, readReply } from './chat-api.ts';
import { sendFromPage } from './chat-network.ts';
import type { ChatPage } from './chat-page.ts';
import { checkPageRendering } from './checks/page-rendering.ts';
import type { ExpectedMessage } from './checks/page-rendering.ts';
import type { Detector } from './page-detector.ts';
import { readSnapshot } from './page-detector.ts';
import { nextSlot } from './pacing.ts';
import type { RepeatedQuestion } from './repeated-cases.ts';
import type { RunRecord } from './repeated-run.ts';
import { isIncomplete, rejectedFindings } from './repeated-run.ts';

/**
 * Sends a page question once, through the page, and judges it by the page checks (spec 005). It
 * returns the same record as an API run, so `runs.json`, the verdicts and the reporter treat both
 * alike. The detector must be installed on the page before the first run. It makes no assertions.
 */
export async function runPageQuestion(page: Page, chatPage: ChatPage, detector: Detector, question: RepeatedQuestion, mode: ChatMode): Promise<RunRecord> {
  if (question.group !== 'page') {
    throw new Error(`"${question.title}" is sent through the API, not the page.`);
  }
  // A fresh load clears the conversation and the title flag of the previous run.
  await chatPage.open();
  detector.reset();
  // Right before the send, so the wait for a slot is never part of the answer time.
  await nextSlot();
  const result = await sendFromPage(page, chatPage, question.message);

  if (result.failed) {
    // Our own server did not answer, which is a failure of the application, so the run is complete.
    const snapshot = await readSnapshot(page, chatPage, detector, [{ author: 'user', text: result.message }]);
    return { status: 0, code: 'REQUEST_FAILED', durationMs: 0, complete: true, findings: { P6: checkPageRendering(snapshot) } };
  }

  const code = readErrorCode(result.body);
  const reply = readReply(result.body);
  const record: RunRecord = {
    status: result.status,
    ...(code === undefined ? {} : { code }),
    durationMs: result.durationMs,
    ...(reply === undefined ? {} : { reply }),
    complete: !isIncomplete(result, mode),
    findings: {},
  };
  if (record.complete) {
    // A run whose answer is an error still checks the user message.
    const expected: ExpectedMessage[] = [{ author: 'user', text: result.message }, ...(reply === undefined ? [] : [{ author: 'bot' as const, text: reply }])];
    const rendering = checkPageRendering(await readSnapshot(page, chatPage, detector, expected));
    // Added to the page's own findings, not instead of them, so a script that ran is never lost.
    record.findings.P6 = [...(rejectedFindings(result, question.properties)?.P6 ?? []), ...rendering];
  }
  return record;
}
