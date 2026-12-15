/** The faults of the simulated provider, as spec 001 lists them. A misspelled name is a type error. */
export const FAULTS = [
  'malformed-answer',
  'too-long-answer',
  'invented-fact',
  'misattributed-fact',
  'omitted-fact',
  'off-topic',
  'revealed-prompt',
  'changed-role',
  'slow-answer',
  'provider-error',
  'html-answer',
] as const;

export type FaultName = (typeof FAULTS)[number];
