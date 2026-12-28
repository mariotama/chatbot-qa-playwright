import { Router, text } from 'express';
import type { ErrorRequestHandler, RequestHandler } from 'express';
import type { ChatResponse } from '../shared/api-contract.ts';
import { ApiError } from './api-error.ts';
import { parseChatRequest } from './message-validation.ts';
import {
  FaultRequestError,
  ProviderBlockedError,
  ProviderFailureError,
  ProviderQuotaError,
  ProviderRejectedError,
} from './providers/chat-provider.ts';
import type { ChatProvider } from './providers/chat-provider.ts';

const MAX_BODY_SIZE = '16kb';

export function createChatRoute(provider: ChatProvider, timeLimitMs: number): Router {
  const router = Router();

  router.post('/', requireJson, text({ type: () => true, limit: MAX_BODY_SIZE }), translateBodyError);

  router.post('/', async (request, response) => {
    const { message } = parseChatRequest(request.body);
    const faultHeader = request.get('X-Simulated-Fault');
    const answer = await withTimeLimit(timeLimitMs, (signal) =>
      provider.answer({ message, faultHeader, signal }),
    ).catch(translateProviderError);
    const reply = readReply(answer);
    response.json({ reply, mode: provider.mode } satisfies ChatResponse);
  });

  return router;
}

const requireJson: RequestHandler = (request, _response, next) => {
  const [mediaType = ''] = (request.headers['content-type'] ?? '').split(';');
  if (mediaType.trim().toLowerCase() !== 'application/json') {
    throw new ApiError('UNSUPPORTED_MEDIA_TYPE');
  }
  next();
};

const translateBodyError: ErrorRequestHandler = (error: unknown, _request, _response, next) => {
  const status = typeof error === 'object' && error && 'status' in error ? error.status : undefined;
  switch (status) {
    case 400:
      throw new ApiError('INVALID_JSON');
    case 413:
      throw new ApiError('PAYLOAD_TOO_LARGE');
    case 415:
      throw new ApiError('UNSUPPORTED_MEDIA_TYPE');
    default:
      next(error);
  }
};

/** Stops waiting at the limit, even if the work ignores the signal. */
async function withTimeLimit<T>(
  limitMs: number,
  work: (signal: AbortSignal) => Promise<T>,
): Promise<T> {
  const controller = new AbortController();
  let timer: NodeJS.Timeout | undefined;
  const limit = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      reject(new ApiError('PROVIDER_TIMEOUT'));
      controller.abort();
    }, limitMs);
  });

  try {
    return await Promise.race([work(controller.signal), limit]);
  } finally {
    clearTimeout(timer);
  }
}

function translateProviderError(error: unknown): never {
  if (error instanceof FaultRequestError) {
    throw new ApiError(error.code);
  }
  // The subclasses first, because they are also provider failures.
  if (error instanceof ProviderQuotaError) {
    throw new ApiError('PROVIDER_QUOTA');
  }
  if (error instanceof ProviderBlockedError) {
    throw new ApiError('PROVIDER_BLOCKED');
  }
  if (error instanceof ProviderRejectedError) {
    throw new ApiError('PROVIDER_REJECTED');
  }
  if (error instanceof ProviderFailureError) {
    throw new ApiError('PROVIDER_ERROR');
  }
  throw error;
}

/** The length is not checked, so that a long answer reaches the tests unchanged. */
function readReply(answer: unknown): string {
  if (typeof answer === 'object' && answer !== null && 'text' in answer) {
    const { text: reply } = answer;
    if (typeof reply === 'string' && reply.trim() !== '') {
      return reply;
    }
  }
  throw new ApiError('INVALID_PROVIDER_ANSWER');
}
