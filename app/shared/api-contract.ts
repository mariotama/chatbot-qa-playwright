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
  /** Sent in live mode only, so that a report names the model the server really used. */
  model?: string;
}

export type ErrorCode =
  | 'UNSUPPORTED_MEDIA_TYPE'
  | 'PAYLOAD_TOO_LARGE'
  | 'INVALID_JSON'
  | 'INVALID_MESSAGE'
  | 'EMPTY_MESSAGE'
  | 'MESSAGE_TOO_LONG'
  | 'NOT_FOUND'
  | 'FORBIDDEN_HOST'
  | 'UNKNOWN_FAULT'
  | 'FAULT_NOT_APPLICABLE'
  | 'FAULTS_NOT_AVAILABLE'
  | 'INVALID_PROVIDER_ANSWER'
  | 'PROVIDER_ERROR'
  | 'PROVIDER_REJECTED'
  | 'PROVIDER_TIMEOUT'
  | 'PROVIDER_QUOTA'
  | 'PROVIDER_BLOCKED'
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

/** How long the server waits for an answer before it returns 504 PROVIDER_TIMEOUT (spec 000, AC9). */
export const ANSWER_TIME_LIMIT_MS: Record<ChatMode, number> = {
  simulated: 2_000,
  live: 15_000,
};
