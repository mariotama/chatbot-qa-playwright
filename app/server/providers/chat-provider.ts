import type { ChatMode } from '../../shared/api-contract.ts';

export interface ProviderRequest {
  message: string;
}

export interface ChatProvider {
  readonly mode: ChatMode;

  /** The result is untyped on purpose: whoever calls a provider must check what it returns. */
  answer(request: ProviderRequest): Promise<unknown>;
}
