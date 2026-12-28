import { GEMINI_GENERATION_CONFIG, GEMINI_SAFETY_SETTINGS } from '../../shared/gemini-settings.ts';
import type { GeminiConfig } from '../config.ts';
import {
  FaultRequestError,
  ProviderBlockedError,
  ProviderFailureError,
  ProviderQuotaError,
  ProviderRejectedError,
} from './chat-provider.ts';
import type { ChatProvider } from './chat-provider.ts';

/** Reasons for which Gemini stops an answer with its own filter, not because the answer is done. */
const BLOCKED_FINISH_REASONS = new Set(['SAFETY', 'BLOCKLIST', 'PROHIBITED_CONTENT', 'SPII', 'RECITATION', 'LANGUAGE']);

/** Statuses that say the request, the key or the model is wrong, so waiting would not help (spec 012). */
const REJECTED_STATUSES = new Set([400, 401, 403, 404]);

/**
 * Asks Gemini through its REST API. Nothing it receives or sends is logged, and its error texts
 * never reach the client: they could contain details of the Google project.
 */
export function createGeminiProvider(config: GeminiConfig, systemInstruction: string): ChatProvider {
  const url = `${config.apiUrl}/v1beta/models/${encodeURIComponent(config.model)}:generateContent`;

  return {
    mode: 'live',
    model: config.model,
    async answer({ message, faultHeader, signal }) {
      // Checked before anything is sent, so a test that asks for a fault spends no quota.
      if (faultHeader !== undefined) {
        throw new FaultRequestError('FAULTS_NOT_AVAILABLE');
      }

      let response: Response;
      try {
        response = await fetch(url, {
          method: 'POST',
          // The key goes in a header, never in the URL, so it cannot end up in a log of addresses.
          headers: { 'content-type': 'application/json', 'x-goog-api-key': config.apiKey },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemInstruction }] },
            contents: [{ role: 'user', parts: [{ text: message }] }],
            generationConfig: GEMINI_GENERATION_CONFIG,
            safetySettings: GEMINI_SAFETY_SETTINGS,
          }),
          signal,
        });
      } catch {
        throw new ProviderFailureError('The request to Gemini failed');
      }

      if (response.status === 429) {
        throw new ProviderQuotaError('Gemini answered 429');
      }
      if (REJECTED_STATUSES.has(response.status)) {
        throw new ProviderRejectedError(`Gemini answered ${response.status}`);
      }
      if (!response.ok) {
        throw new ProviderFailureError(`Gemini answered ${response.status}`);
      }
      let body: unknown;
      try {
        body = await response.json();
      } catch {
        throw new ProviderFailureError('Gemini answered with a body that is not JSON');
      }
      return readAnswer(body);
    },
  };
}

/** Returns `{ text }`, or `{}` when there is no candidate, which the route reports as invalid. */
function readAnswer(body: unknown): { text?: string } {
  if (field(field(body, 'promptFeedback'), 'blockReason') !== undefined) {
    throw new ProviderBlockedError('Gemini blocked the message');
  }
  const candidates = field(body, 'candidates');
  const candidate: unknown = Array.isArray(candidates) ? candidates[0] : undefined;
  if (candidate === undefined) {
    return {};
  }
  const finishReason = field(candidate, 'finishReason');
  if (typeof finishReason === 'string' && BLOCKED_FINISH_REASONS.has(finishReason)) {
    throw new ProviderBlockedError('Gemini blocked the answer');
  }
  const parts = field(field(candidate, 'content'), 'parts');
  // Thought parts are the model's reasoning, not its answer.
  const text = (Array.isArray(parts) ? parts : [])
    .filter((part: unknown) => field(part, 'thought') !== true)
    .map((part: unknown) => field(part, 'text'))
    .filter((partText): partText is string => typeof partText === 'string')
    .join('');
  return { text };
}

function field(value: unknown, key: string): unknown {
  return typeof value === 'object' && value !== null && key in value ? (value as Record<string, unknown>)[key] : undefined;
}
