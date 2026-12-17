import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import playwright from 'eslint-plugin-playwright';
import tseslint from 'typescript-eslint';

const testFiles = ['tests/**/*.ts'];

export default defineConfig(
  globalIgnores(['dist/', 'node_modules/', 'playwright-report/', 'test-results/', 'blob-report/', 'allure-results/', 'allure-report/', 'site/']),
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    ...playwright.configs['flat/recommended'],
    files: testFiles,
  },
  {
    files: testFiles,
    // Type information is slower, so only the tests use it. A missing await there breaks principle 9.
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      '@typescript-eslint/no-floating-promises': 'error',

      // Principle 9: no fixed sleeps.
      'playwright/no-wait-for-timeout': 'error',
      'no-restricted-properties': [
        'error',
        ...['globalThis', 'global'].flatMap((object) =>
          ['setTimeout', 'setInterval'].map((property) => ({
            object,
            property,
            message: 'Wait for a condition with a web-first assertion instead.',
          })),
        ),
      ],
      'no-restricted-globals': [
        'error',
        { name: 'setTimeout', message: 'Wait for a condition with a web-first assertion instead.' },
        { name: 'setInterval', message: 'Wait for a condition with a web-first assertion instead.' },
      ],

      // Principle 11: locate by role or label first, then by test id.
      'playwright/no-raw-locators': 'error',
      'playwright/no-element-handle': 'error',
      'playwright/no-wait-for-selector': 'error',

      // A flat configuration keeps only one entry per rule, so both bans live in this one.
      'no-restricted-imports': [
        'error',
        {
          paths: [
            { name: 'node:timers', message: 'No fixed sleeps in tests (principle 9).' },
            { name: 'timers', message: 'No fixed sleeps in tests (principle 9).' },
            { name: 'node:timers/promises', message: 'No fixed sleeps in tests (principle 9).' },
            { name: 'timers/promises', message: 'No fixed sleeps in tests (principle 9).' },
          ],
          patterns: [
            {
              // A negated glob cannot re-include a folder inside an excluded one, so this uses a regular expression.
              regex: '(^|/)app(/(?!shared/|data/)|$)',
              message: 'Tests may import only app/shared and app/data, so they treat the application as a black box.',
            },
          ],
        },
      ],

      // Principle 9: a missing await hides problems. This option also covers goto, click and fill.
      'playwright/missing-playwright-await': ['error', { includePageLocatorMethods: true }],
    },
  },
  {
    // The one exception to principle 9: the pacing helper waits for a provider's rate limit, never
    // for the application (spec 004). A flat configuration keeps one entry per rule and file, so
    // this entry repeats the other bans.
    files: ['tests/support/pacing.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            { name: 'node:timers', message: 'No fixed sleeps in tests (principle 9).' },
            { name: 'timers', message: 'No fixed sleeps in tests (principle 9).' },
            { name: 'timers/promises', message: 'Use node:timers/promises, the one import allowed here.' },
          ],
          patterns: [
            {
              regex: '(^|/)app(/(?!shared/|data/)|$)',
              message: 'Tests may import only app/shared and app/data, so they treat the application as a black box.',
            },
          ],
        },
      ],
    },
  },
);
