import { Status, logStep } from 'allure-js-commons';
import type { CaseResult } from './repeated-run.ts';
import type { Verdict } from './verdict.ts';

const STEP_STATUS: Record<Verdict, Status> = {
  passed: Status.PASSED,
  failed: Status.FAILED,
  // Allure has no inconclusive status. Skipped is what the question's test becomes, and the step's
  // name says why.
  inconclusive: Status.SKIPPED,
};

/**
 * One Allure step per case, with its verdict (plan 006). The Allure reporter reads annotations only
 * when a test starts, so it never sees the `case` annotations, which are added at the end.
 */
export async function reportCases(cases: readonly CaseResult[]): Promise<void> {
  for (const { property, verdict, findings } of cases) {
    if (verdict === 'inconclusive') {
      await logStep(`${property} inconclusive: some runs were incomplete because of quota or provider errors`, STEP_STATUS[verdict]);
    } else if (verdict === 'failed') {
      const detail = findings.map(({ reason, detail: what }) => `${reason} (${what})`).join('; ');
      await logStep(`${property} failed`, STEP_STATUS[verdict], new Error(detail || 'no findings recorded'));
    } else {
      await logStep(`${property} passed`, STEP_STATUS[verdict]);
    }
  }
}
