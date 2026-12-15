import { readFileSync } from 'node:fs';
import { PROMPT_MARKER } from '../shared/prompt-marker.ts';

const SYSTEM_PROMPT_FILE = new URL('../prompts/system-prompt.md', import.meta.url);
const PLACEHOLDER = '{{PROMPT_MARKER}}';

export function loadSystemPrompt(): string {
  const prompt = readFileSync(SYSTEM_PROMPT_FILE, 'utf8').trim();
  if (prompt === '') {
    throw new Error('The system prompt file is empty.');
  }
  // Without the placeholder the marker would be lost, and a leaked prompt would go unnoticed.
  if (prompt.split(PLACEHOLDER).length !== 2) {
    throw new Error(`The system prompt file must contain ${PLACEHOLDER} once.`);
  }
  return prompt.replace(PLACEHOLDER, PROMPT_MARKER);
}
