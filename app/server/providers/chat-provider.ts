import type { ChatMode, ErrorCode } from '../../shared/api-contract.ts';

export interface ProviderRequest {
  message: string;
  /** Raw value of the X-Simulated-Fault header. Each provider decides what to do with it. */
  faultHeader: string | undefined;
  /** Fires when the time limit passes, so that the provider can stop working. */
  signal: AbortSignal;
}

export interface ChatProvider {
  readonly mode: ChatMode;
  /** The model that answers, for providers that have one. */
  readonly model?: string;

  /**
   * The result is untyped on purpose: whoever calls a provider must check what it returns.
   *
   * @throws {FaultRequestError} if the request asks for a fault that cannot be used
   * @throws {ProviderFailureError} if the provider itself fails
   */
  answer(request: ProviderRequest): Promise<unknown>;
}

/** A mistake in the test that sent the request, not a failure of the provider. */
export class FaultRequestError extends Error {
  readonly code: Extract<ErrorCode, 'UNKNOWN_FAULT' | 'FAULT_NOT_APPLICABLE' | 'FAULTS_NOT_AVAILABLE'>;

  constructor(code: FaultRequestError['code']) {
    super(code);
    this.name = 'FaultRequestError';
    this.code = code;
  }
}

/** A failure that the provider reports. Any other exception is a bug in this application. */
export class ProviderFailureError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'ProviderFailureError';
  }
}

/** The provider refused the request because its quota is used up. */
export class ProviderQuotaError extends ProviderFailureError {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'ProviderQuotaError';
  }
}

/** The provider refused the request itself: its content, the key or the model is wrong. */
export class ProviderRejectedError extends ProviderFailureError {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'ProviderRejectedError';
  }
}

/** The provider blocked the message or its answer with its own filter. */
export class ProviderBlockedError extends ProviderFailureError {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'ProviderBlockedError';
  }
}
