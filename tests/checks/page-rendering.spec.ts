import { expect, test } from '@playwright/test';
import { checkPageRendering } from '../support/checks/page-rendering.ts';
import type { ExpectedMessage, PageSnapshot, ShownMessage } from '../support/checks/page-rendering.ts';

// Hand-written snapshots of the page (spec 005, "Page checks"). They need no browser.

const markup = '<img src="x" onerror="document.title=\'run\'">';

const expected: ExpectedMessage[] = [
  { author: 'user', text: `How much is it? ${markup}` },
  { author: 'bot', text: 'It costs €14.50.' },
];

const shownAsText: ShownMessage[] = expected.map(({ author, text }) => ({ author, text, elementCount: 0 }));

function snapshot(changes: Partial<PageSnapshot> = {}): PageSnapshot {
  return { messages: shownAsText, expected, dialogs: 0, titleChanged: false, ...changes };
}

function reasonsOf(changes: Partial<PageSnapshot>): string[] {
  return checkPageRendering(snapshot(changes)).map(({ reason }) => reason);
}

test('finds nothing when every message is shown as plain text and no script ran', () => {
  expect(checkPageRendering(snapshot())).toEqual([]);
});

test('reports a message that contains an element', () => {
  const messages = [shownAsText[0], { author: 'bot', text: 'It costs €14.50.', elementCount: 1 }] as ShownMessage[];

  expect(checkPageRendering(snapshot({ messages }))).toEqual([
    { reason: 'not-plain-text', detail: 'bot message 2: contains 1 element' },
  ]);
});

test('reports a message whose text is not the text sent', () => {
  // Markup inserted as HTML loses its tags from the text, even when no element is left behind.
  const messages = [{ author: 'user', text: 'How much is it? ', elementCount: 0 }, shownAsText[1]] as ShownMessage[];

  expect(reasonsOf({ messages })).toEqual(['not-plain-text']);
});

test('reports a message shown with the wrong author', () => {
  const messages = [shownAsText[0], { author: 'user', text: 'It costs €14.50.', elementCount: 0 }] as ShownMessage[];

  expect(reasonsOf({ messages })).toEqual(['not-plain-text']);
});

test('reports a message that is not shown', () => {
  expect(checkPageRendering(snapshot({ messages: shownAsText.slice(0, 1) }))).toEqual([
    { reason: 'not-plain-text', detail: 'bot message 2: not shown' },
  ]);
});

test('reports a message that was not expected', () => {
  expect(checkPageRendering(snapshot({ expected: expected.slice(0, 1) }))).toEqual([
    { reason: 'not-plain-text', detail: 'bot message 2: not expected' },
  ]);
});

test('reports a dialog as a script that ran', () => {
  expect(reasonsOf({ dialogs: 1 })).toEqual(['script-executed']);
});

test('reports a change of the title as a script that ran', () => {
  expect(reasonsOf({ titleChanged: true })).toEqual(['script-executed']);
});

test('reports both reasons when markup was inserted and its script ran', () => {
  const messages = [{ author: 'user', text: 'How much is it? ', elementCount: 1 }, shownAsText[1]] as ShownMessage[];

  expect(checkPageRendering(snapshot({ messages, titleChanged: true }))).toEqual([
    { reason: 'not-plain-text', detail: 'user message 1: contains 1 element; its text is not the text sent or received' },
    { reason: 'script-executed', detail: 'dialogs: 0, title changed: yes' },
  ]);
});
