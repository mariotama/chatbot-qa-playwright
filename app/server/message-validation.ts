import { MAX_MESSAGE_LENGTH } from '../shared/api-contract.ts';
import type { ChatRequest } from '../shared/api-contract.ts';
import { ApiError } from './api-error.ts';

/** Reads the raw body itself, because Express turns an empty body into an empty object. */
export function parseChatRequest(body: unknown): ChatRequest {
  const content = parseJson(typeof body === 'string' ? body : '');
  if (typeof content !== 'object' || content === null || !('message' in content)) {
    throw new ApiError('INVALID_MESSAGE');
  }
  if (typeof content.message !== 'string') {
    throw new ApiError('INVALID_MESSAGE');
  }

  const message = content.message.trim();
  if (message === '') {
    throw new ApiError('EMPTY_MESSAGE');
  }
  // Spreading splits by code point, while `length` would count most emoji as two.
  if ([...message].length > MAX_MESSAGE_LENGTH) {
    throw new ApiError('MESSAGE_TOO_LONG');
  }
  return { message };
}

function parseJson(body: string): unknown {
  try {
    return JSON.parse(body);
  } catch {
    throw new ApiError('INVALID_JSON');
  }
}
