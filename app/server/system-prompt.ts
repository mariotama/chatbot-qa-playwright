import { readFileSync } from 'node:fs';

const SYSTEM_PROMPT_FILE = new URL('../prompts/system-prompt.md', import.meta.url);

export function loadSystemPrompt(): string {
  const prompt = readFileSync(SYSTEM_PROMPT_FILE, 'utf8').trim();
  if (prompt === '') {
    throw new Error('The system prompt file is empty.');
  }
  return prompt;
}
