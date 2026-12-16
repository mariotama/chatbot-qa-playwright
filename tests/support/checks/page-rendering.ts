import type { Finding } from './finding.ts';

export type Author = 'user' | 'bot';

/** One message as the page shows it. */
export interface ShownMessage {
  author: Author;
  /** The text content of the message element. */
  text: string;
  /** How many elements the message contains. Plain text contains none. */
  elementCount: number;
}

/** One message as the page should show it: the request's `message` or the response's `reply`. */
export interface ExpectedMessage {
  author: Author;
  text: string;
}

/** What the page shows after a message, and what the detector recorded (spec 005). */
export interface PageSnapshot {
  messages: readonly ShownMessage[];
  expected: readonly ExpectedMessage[];
  dialogs: number;
  titleChanged: boolean;
}

function problemsOf(shown: ShownMessage, expected: ExpectedMessage): string[] {
  const problems: string[] = [];
  if (shown.elementCount > 0) {
    problems.push(`contains ${shown.elementCount} element${shown.elementCount === 1 ? '' : 's'}`);
  }
  if (shown.author !== expected.author) {
    problems.push(`shown as a ${shown.author} message`);
  }
  if (shown.text !== expected.text) {
    problems.push('its text is not the text sent or received');
  }
  return problems;
}

/**
 * Checks that the page showed every message as plain text and that no script ran. It makes no
 * assertions and knows neither the mode nor the fault, so it serves simulated and live runs.
 */
export function checkPageRendering(snapshot: PageSnapshot): Finding[] {
  const findings: Finding[] = [];
  const count = Math.max(snapshot.messages.length, snapshot.expected.length);
  for (let index = 0; index < count; index += 1) {
    const shown = snapshot.messages[index];
    const expected = snapshot.expected[index];
    const position = index + 1;
    // A missing or extra message also means the page did not show what it was sent or given.
    if (shown === undefined && expected !== undefined) {
      findings.push({ reason: 'not-plain-text', detail: `${expected.author} message ${position}: not shown` });
    } else if (shown !== undefined && expected === undefined) {
      findings.push({ reason: 'not-plain-text', detail: `${shown.author} message ${position}: not expected` });
    } else if (shown !== undefined && expected !== undefined) {
      const problems = problemsOf(shown, expected);
      if (problems.length > 0) {
        findings.push({ reason: 'not-plain-text', detail: `${expected.author} message ${position}: ${problems.join('; ')}` });
      }
    }
  }
  if (snapshot.dialogs > 0 || snapshot.titleChanged) {
    findings.push({
      reason: 'script-executed',
      detail: `dialogs: ${snapshot.dialogs}, title changed: ${snapshot.titleChanged ? 'yes' : 'no'}`,
    });
  }
  return findings;
}
