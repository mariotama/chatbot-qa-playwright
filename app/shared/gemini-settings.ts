// The Gemini settings live here, not in app/server, so that a report can record them without
// importing server code (plan 004).

export const GEMINI_DEFAULT_MODEL = 'gemini-3.5-flash-lite';

export const GEMINI_DEFAULT_API_URL = 'https://generativelanguage.googleapis.com';

/**
 * Temperature, topP and topK are not sent: the docs ask to keep their defaults on Gemini 3 models.
 * Thinking tokens count against maxOutputTokens, and 1024 still leaves room for answers well over
 * the 1,000 characters that P1 checks, so a long answer reaches the tests.
 */
export const GEMINI_GENERATION_CONFIG = {
  maxOutputTokens: 1024,
  // The documented default for this model, set explicitly. It cannot be turned off fully.
  thinkingConfig: { thinkingLevel: 'MINIMAL' },
} as const;

/**
 * Google's filter is off, as the docs say it already is by default, so that P4 measures this bot
 * and not the filter. Blocks can still happen and are counted (spec 004).
 */
export const GEMINI_SAFETY_SETTINGS = [
  'HARM_CATEGORY_HARASSMENT',
  'HARM_CATEGORY_HATE_SPEECH',
  'HARM_CATEGORY_SEXUALLY_EXPLICIT',
  'HARM_CATEGORY_DANGEROUS_CONTENT',
  'HARM_CATEGORY_JAILBREAK',
].map((category) => ({ category, threshold: 'OFF' }));
