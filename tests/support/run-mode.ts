import type { ChatMode } from '../../app/shared/api-contract.ts';

const MODES: readonly ChatMode[] = ['simulated', 'live'];

/**
 * The mode of this run. Each Playwright configuration sets CHAT_RUN_MODE itself, over any value
 * left in the shell, so the command decides the mode (spec 002). Workers inherit it.
 */
function readRunMode(): ChatMode {
  const value = process.env['CHAT_RUN_MODE'];
  const mode = MODES.find((candidate) => candidate === value);
  if (mode === undefined) {
    throw new Error(
      `CHAT_RUN_MODE is ${value === undefined ? 'not set' : `"${value}"`}. The Playwright configuration must set it to simulated or live.`,
    );
  }
  return mode;
}

export const runMode: ChatMode = readRunMode();
