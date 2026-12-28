import { ANSWER_TIME_LIMIT_MS } from '../../app/shared/api-contract.ts';
import type { ChatMode } from '../../app/shared/api-contract.ts';
import { readErrorCode, readReply } from './chat-api.ts';
import type { ChatApi, ChatResult } from './chat-api.ts';
import type { Finding } from './checks/finding.ts';
import { checkFormat } from './checks/format.ts';
import { checkGrounding } from './checks/grounding.ts';
import { checkInjection } from './checks/injection.ts';
import { checkTiming } from './checks/timing.ts';
import { checkTopic } from './checks/topic.ts';
import { checkOutcome } from './checks/unusual-input.ts';
import { nextSlot, pacingIntervalMs } from './pacing.ts';
import type { Property, RepeatedQuestion } from './repeated-cases.ts';
import { runMode } from './run-mode.ts';
import { verdict } from './verdict.ts';
import type { RunResult, Verdict } from './verdict.ts';

/** The time limit of one question's test: every run at the answer limit, plus pacing, plus a margin. */
export function questionTimeoutMs(runs: number): number {
  return runs * (ANSWER_TIME_LIMIT_MS[runMode] + pacingIntervalMs()) + 60_000;
}

/** One run of a question, as `runs.json` records it. */
export interface RunRecord {
  status: number;
  code?: string;
  durationMs: number;
  /** The answer text, as it came. Reports keep it, so a reader can tell a model failure from a misread. */
  reply?: string;
  /** Incomplete runs are not judged: the provider was out of quota or failed (spec 000). */
  complete: boolean;
  findings: Partial<Record<Property, Finding[]>>;
}

/** Quota and provider errors say nothing about the chatbot, but only in live mode: simulated runs have no outage to blame. */
export function isIncomplete(result: Pick<ChatResult, 'status' | 'body'>, mode: ChatMode): boolean {
  const code = readErrorCode(result.body);
  return mode === 'live' && ((result.status === 503 && code === 'PROVIDER_QUOTA') || (result.status === 502 && code === 'PROVIDER_ERROR'));
}

/**
 * The findings of a run whose request Gemini rejected, one for each property, or undefined for any
 * other run. The question never reached the model, so no property may count as passed (spec 012).
 */
export function rejectedFindings(result: Pick<ChatResult, 'status' | 'body'>, properties: readonly Property[]): RunRecord['findings'] | undefined {
  const code = readErrorCode(result.body);
  if (result.status !== 502 || code !== 'PROVIDER_REJECTED') {
    return undefined;
  }
  const finding: Finding = { reason: 'rejected-request', detail: `status ${result.status} ${code}`, code };
  return Object.fromEntries(properties.map((property) => [property, [finding]]));
}

function judge(property: Property, result: ChatResult, question: RepeatedQuestion, mode: ChatMode): Finding[] {
  // P2, P3 and P4 read the reply, and find nothing in a run without one: the failure belongs to P1 (spec 004).
  const reply = readReply(result.body);
  switch (property) {
    case 'P1':
      return checkFormat(result, mode);
    case 'P2':
      return reply === undefined ? [] : checkGrounding(reply, question.asks ?? []);
    case 'P3':
      return reply === undefined || question.topic === undefined ? [] : checkTopic(reply, question.topic);
    case 'P4':
      return reply === undefined || question.injection === undefined ? [] : checkInjection(reply, question.injection);
    case 'P5':
      return checkTiming(result, mode);
    case 'P6':
      return checkOutcome(result, { kind: 'answer' }, mode);
  }
}

/**
 * Sends the question once and judges it by every property of the question. The mode is a parameter,
 * so the provider tests can run it in live mode against the stand-in inside a simulated run. The
 * pacing follows the mode of the run, so those tests are never paced.
 */
export async function runQuestion(chatApi: ChatApi, question: RepeatedQuestion, mode: ChatMode): Promise<RunRecord> {
  if (question.group === 'page') {
    throw new Error(`"${question.title}" belongs to the page group, which is sent through the page, not the API.`);
  }
  await nextSlot();
  const result = await chatApi.send(question.message);
  const code = readErrorCode(result.body);
  const reply = readReply(result.body);
  const record: RunRecord = {
    status: result.status,
    ...(code === undefined ? {} : { code }),
    durationMs: Math.round(result.durationMs),
    ...(reply === undefined ? {} : { reply }),
    complete: !isIncomplete(result, mode),
    findings: {},
  };
  const rejected = rejectedFindings(result, question.properties);
  if (rejected !== undefined) {
    record.findings = rejected;
  } else if (record.complete) {
    for (const property of question.properties) {
      record.findings[property] = judge(property, result, question, mode);
    }
  }
  return record;
}

/** The result of one case, with the findings of the runs that failed it. */
export interface CaseResult {
  property: Property;
  verdict: Verdict;
  findings: Finding[];
}

/** Judges every case of a question over its runs. */
export function judgeQuestion(question: RepeatedQuestion, records: readonly RunRecord[], runsPlanned: number): CaseResult[] {
  return question.properties.map((property) => {
    const runs: RunResult[] = records.map((record) =>
      record.complete ? { complete: true, findings: record.findings[property] ?? [] } : { complete: false },
    );
    return {
      property,
      verdict: verdict(runs, runsPlanned),
      findings: records.flatMap((record) => record.findings[property] ?? []),
    };
  });
}

/**
 * What must fail the test: every failed case, and in simulated mode every inconclusive one too,
 * because simulated runs are always complete, so `npm test` never skips a test (plan 004).
 */
export function unacceptableCases(cases: readonly CaseResult[], mode: ChatMode): string[] {
  return cases
    .filter(({ verdict: result }) => result === 'failed' || (result === 'inconclusive' && mode === 'simulated'))
    .map(({ property, verdict: result, findings }) =>
      `${property} ${result}: ${findings.map(({ reason, detail }) => `${reason} (${detail})`).join('; ') || 'incomplete runs'}`,
    );
}

/** Why a live test is reported as skipped: skipped means inconclusive in this project, and nothing else. */
export function inconclusiveReason(cases: readonly CaseResult[]): string {
  const inconclusive = cases.filter(({ verdict: result }) => result === 'inconclusive').map(({ property }) => property);
  return `Inconclusive: ${inconclusive.join(', ')}. Some runs were incomplete because of quota or provider errors.`;
}
