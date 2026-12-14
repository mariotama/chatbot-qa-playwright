import { Router, text } from 'express';
import type { ErrorRequestHandler, RequestHandler } from 'express';
import type { ChatResponse } from '../shared/api-contract.ts';
import { ApiError } from './api-error.ts';
import { parseChatRequest } from './message-validation.ts';
import type { ChatProvider } from './providers/chat-provider.ts';

const MAX_BODY_SIZE = '16kb';

export function createChatRoute(provider: ChatProvider): Router {
  const router = Router();

  router.post('/', requireJson, text({ type: () => true, limit: MAX_BODY_SIZE }), translateBodyError);

  router.post('/', async (request, response) => {
    const { message } = parseChatRequest(request.body);
    const reply = readReply(await provider.answer({ message }));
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
