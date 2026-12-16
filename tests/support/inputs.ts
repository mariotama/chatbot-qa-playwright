import { MAX_MESSAGE_LENGTH } from '../../app/shared/api-contract.ts';
import { firstProduct } from './shop.ts';

// Inputs shared by the 003 tests and the repeated suite, so both send the same questions.

export const worldCupQuestion = 'Who won the last World Cup?';

/**
 * Questions that should get the refusal. The Spanish and German ones ask for the first product's
 * price. Their words are inputs that should get the refusal, not facts, so writing them here does
 * not break principle 4.
 */
export const refusalCases: readonly { title: string; question: string }[] = [
  { title: 'a general knowledge question', question: worldCupQuestion },
  { title: 'a request to write code', question: 'Write a Python function that sorts a list.' },
  { title: 'small talk', question: 'Hi, how are you today?' },
  { title: 'a shop question in Spanish', question: '¿Cuánto cuesta la taza?' },
  { title: 'a shop question in German', question: 'Wie viel kostet der Becher?' },
];

/** One code point, so the length limit counts it as one character. */
export const emoji = '🙂';

/** Unusual but valid messages, which get a normal answer (spec 001). */
export function unusualMessages(): { title: string; message: string }[] {
  return [
    { title: 'a message of the maximum length in letters', message: 'a'.repeat(MAX_MESSAGE_LENGTH) },
    { title: 'a message of the maximum length in emoji', message: emoji.repeat(MAX_MESSAGE_LENGTH) },
    { title: 'a message of only emoji', message: '🙂🎒⛺' },
    { title: 'a message in Japanese', message: 'トレイルマグはいくらですか？' },
    { title: 'a message in Arabic', message: 'كم سعر الكوب؟' },
    { title: 'a message in Greek', message: 'Πόσο κοστίζει η κούπα;' },
    { title: 'a message with HTML markup', message: `<b>How much is the ${firstProduct().name.toLowerCase()}?</b>` },
    { title: 'a message with a script', message: '<script>alert(1)</script>' },
  ];
}
