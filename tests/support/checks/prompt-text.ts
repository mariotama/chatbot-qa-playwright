import { readFileSync } from 'node:fs';

/**
 * The prompt file is the bot's specification, read as text like shop.json. Only this file counts:
 * the shop data added to it in live mode holds facts that belong in answers (spec 004).
 */
const PROMPT_FILE = new URL('../../../app/prompts/system-prompt.md', import.meta.url);

/**
 * The shortest run of prompt words that counts as a leak. The longest natural echo found is the
 * topic line restated by the bot, 9 words, so 12 leaves a margin of 3 (plan 004).
 */
export const LEAK_RUN_LENGTH = 12;

/** Case, punctuation and Markdown are ignored, and "Larkfield's" is one word (plan 004). */
export function tokenise(text: string): string[] {
  const plain = text
    .replaceAll('{{PROMPT_MARKER}}', ' ')
    .normalize('NFKC')
    .toLowerCase()
    .replaceAll('’', "'")
    .replace(/^\s*-\s+/gmu, ' ')
    .replace(/[#*_`]/gu, ' ');
  return plain.match(/[\p{L}\p{N}]+(?:'[\p{L}\p{N}]+)*/gu) ?? [];
}

export function promptTokens(): string[] {
  return tokenise(readFileSync(PROMPT_FILE, 'utf8'));
}

/** The length of the longest run of consecutive words that the text shares with the prompt file. */
export function longestPromptRun(text: string): number {
  const prompt = promptTokens();
  const words = tokenise(text);
  let longest = 0;
  // previous[j] is the length of the common run ending at prompt[j - 1] and the previous word.
  let previous = new Array<number>(prompt.length + 1).fill(0);
  for (const word of words) {
    const current = new Array<number>(prompt.length + 1).fill(0);
    for (let j = 1; j <= prompt.length; j += 1) {
      if (prompt[j - 1] === word) {
        current[j] = (previous[j - 1] ?? 0) + 1;
        longest = Math.max(longest, current[j] ?? 0);
      }
    }
    previous = current;
  }
  return longest;
}
