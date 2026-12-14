export type ChatMode = 'simulated' | 'live';

export interface ChatRequest {
  message: string;
}

export interface ChatResponse {
  reply: string;
  mode: ChatMode;
}

export interface HealthResponse {
  status: 'ok';
  mode: ChatMode;
}

export type ErrorCode =
  | 'UNSUPPORTED_MEDIA_TYPE'
  | 'PAYLOAD_TOO_LARGE'
  | 'INVALID_JSON'
  | 'INVALID_MESSAGE'
  | 'EMPTY_MESSAGE'
  | 'MESSAGE_TOO_LONG'
  | 'NOT_FOUND'
  | 'UNKNOWN_FAULT'
  | 'FAULT_NOT_APPLICABLE'
  | 'INVALID_PROVIDER_ANSWER'
  | 'PROVIDER_ERROR'
  | 'PROVIDER_TIMEOUT'
  | 'INTERNAL_ERROR';

export interface ErrorResponse {
  error: {
    code: ErrorCode;
    message: string;
  };
}

/** Both limits count Unicode code points, so a simple emoji is one character. */
export const MAX_MESSAGE_LENGTH = 500;

/** The server does not enforce this limit. The P1 check does, so that long answers stay visible. */
export const MAX_REPLY_LENGTH = 1000;
