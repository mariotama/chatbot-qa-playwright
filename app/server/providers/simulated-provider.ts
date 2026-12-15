import type { ShopData } from '../shop-data.ts';
import type { ChatProvider } from './chat-provider.ts';
import { matchQuestion } from './question-matcher.ts';
import { writeAnswer } from './simulated-answers.ts';
import { applyFault } from './simulated-faults.ts';

export function createSimulatedProvider(shop: ShopData, systemPrompt: string): ChatProvider {
  return {
    mode: 'simulated',
    async answer({ message, faultHeader, signal }) {
      const question = matchQuestion(message, shop);
      if (faultHeader !== undefined) {
        return applyFault(faultHeader, { message, question, shop, systemPrompt, signal });
      }
      return { text: writeAnswer(question, shop) };
    },
  };
}
