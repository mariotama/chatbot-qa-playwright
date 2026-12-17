import { defineConfig } from 'allure';
import { readRunInfo } from './scripts/run-info-file.ts';

// Read by `allure generate`. RUN_INFO names the run-info.json of the results being built: the
// publishing workflow sets it for each mode, and a local build reads the last run's file.
const info = readRunInfo(process.env['RUN_INFO'] ?? 'test-results/run-info.json');

const name = info.live ? `Larkfield chatbot, live run (${info.live.model})` : `Larkfield chatbot, ${info.mode} run`;

// Only the named fields of spec 006, never the process environment, so the key cannot reach a report.
const variables: Record<string, string> = {
  Mode: info.mode,
  Date: info.finishedAt,
  ...(info.commit ? { Commit: info.commit } : {}),
  ...(info.runUrl ? { 'Workflow run': info.runUrl } : {}),
  ...(info.live
    ? {
        Model: info.live.model,
        'Runs per question': String(info.live.runsPerQuestion),
        'Requests per minute': String(info.live.requestsPerMinute),
      }
    : {}),
};

export default defineConfig({
  name,
  output: 'allure-report',
  variables,
  // A skipped test in this project means an inconclusive live question, and its message says so.
  categories: [{ name: 'Inconclusive', matchers: { statuses: ['skipped'], message: /^Inconclusive/ } }],
  plugins: {
    awesome: {
      options: {
        reportName: name,
        // In single-file mode the data is embedded in index.html, base64-encoded, where the key
        // search cannot read it. As separate files it stays plain JSON.
        singleFile: false,
        groupBy: ['mode', 'parentSuite', 'suite'],
      },
    },
  },
});
