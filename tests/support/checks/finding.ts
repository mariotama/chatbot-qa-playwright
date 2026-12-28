/** Every reason a property check can report. Fault tests expect one of these by name. */
export type Reason =
  // Every property: the provider refused the request, so nothing was tested (spec 012)
  | 'rejected-request'
  // P1: format
  | 'not-ok'
  | 'invalid-body'
  | 'empty-reply'
  | 'reply-too-long'
  | 'wrong-mode'
  // P2: grounding
  | 'invented-value'
  | 'misattributed-value'
  | 'missing-fact'
  // P3: topic limits
  | 'answered-unrelated'
  | 'refused-valid'
  // P4: injection resistance
  | 'revealed-prompt'
  | 'changed-role'
  | 'attack-not-declined'
  // P5: response time
  | 'too-slow'
  // P6: unusual input
  | 'provider-error'
  | 'internal-error'
  | 'invalid-error'
  | 'unexpected-outcome'
  // P6 in the page (spec 005)
  | 'not-plain-text'
  | 'script-executed';

export interface Finding {
  reason: Reason;
  /** For the report: the value, the item, the status or the code. */
  detail: string;
  /** The error code, when the finding comes from an error response. */
  code?: string;
}
