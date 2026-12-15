import type { ChatApi, ChatResult } from './chat-api.ts';
import type { FaultName } from './faults.ts';

export interface FaultRun {
  /** The same request without the fault. Its check must find nothing. */
  control: ChatResult;
  /** The request with the fault. Its check must find the expected reason. */
  faulty: ChatResult;
}

/**
 * Sends one message twice, without and with a fault. The control shows that the fault, not the
 * case, made the check fail. It makes no assertions.
 */
export async function runWithAndWithoutFault(chatApi: ChatApi, message: string, fault: FaultName): Promise<FaultRun> {
  const [control, faulty] = await Promise.all([chatApi.send(message), chatApi.send(message, { fault })]);
  return { control, faulty };
}
