import type { ErrorRequestHandler } from 'express';
import { MAX_MESSAGE_LENGTH } from '../shared/api-contract.ts';
import type { ErrorCode, ErrorResponse } from '../shared/api-contract.ts';

const ERRORS: Record<ErrorCode, { status: number; message: string }> = {
  UNSUPPORTED_MEDIA_TYPE: { status: 415, message: 'Send the message as JSON.' },
  PAYLOAD_TOO_LARGE: { status: 413, message: 'The request is too large.' },
  INVALID_JSON: { status: 400, message: 'The request is not valid JSON.' },
  INVALID_MESSAGE: { status: 400, message: 'The request needs a "message" field with text.' },
  EMPTY_MESSAGE: { status: 400, message: 'Write a message first.' },
  MESSAGE_TOO_LONG: {
    status: 400,
    message: `Messages can have up to ${MAX_MESSAGE_LENGTH} characters.`,
  },
  NOT_FOUND: { status: 404, message: 'This address does not exist.' },
  FORBIDDEN_HOST: { status: 403, message: 'Open the chat at http://127.0.0.1 or http://localhost.' },
  UNKNOWN_FAULT: { status: 400, message: 'The simulated fault does not exist.' },
  FAULT_NOT_APPLICABLE: {
    status: 400,
    message: 'The simulated fault needs a question about a fact in the shop data.',
  },
  FAULTS_NOT_AVAILABLE: { status: 400, message: 'Simulated faults are not available in live mode.' },
  INVALID_PROVIDER_ANSWER: { status: 502, message: 'The assistant gave an invalid answer.' },
  PROVIDER_ERROR: { status: 502, message: 'The assistant is not available. Try again later.' },
  // The same message on purpose: only whoever runs the tests can act on the difference (spec 012).
  PROVIDER_REJECTED: { status: 502, message: 'The assistant is not available. Try again later.' },
  PROVIDER_TIMEOUT: { status: 504, message: 'The assistant took too long to answer. Try again.' },
  PROVIDER_QUOTA: { status: 503, message: 'The assistant is busy. Try again later.' },
  PROVIDER_BLOCKED: { status: 502, message: 'The assistant could not answer this message.' },
  INTERNAL_ERROR: { status: 500, message: 'Something went wrong. Try again later.' },
};

export class ApiError extends Error {
  readonly code: ErrorCode;

  constructor(code: ErrorCode) {
    super(code);
    this.name = 'ApiError';
    this.code = code;
  }
}

export const handleError: ErrorRequestHandler = (error: unknown, _request, response, next) => {
  if (response.headersSent) {
    next(error);
    return;
  }

  let code: ErrorCode = 'INTERNAL_ERROR';
  if (error instanceof ApiError) {
    code = error.code;
  } else {
    // The client only gets a general message, so the cause has to be visible here.
    console.error(error);
  }

  const { status, message } = ERRORS[code];
  response.status(status).json({ error: { code, message } } satisfies ErrorResponse);
};
