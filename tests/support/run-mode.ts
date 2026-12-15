import type { ChatMode } from '../../app/shared/api-contract.ts';

/** The mode every test expects. Spec 004 adds live runs, and only this value changes. */
export const runMode: ChatMode = 'simulated';
