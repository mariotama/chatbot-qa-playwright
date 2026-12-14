import type { ShopData } from '../shop-data.ts';
import type { ChatProvider } from './chat-provider.ts';
import { matchQuestion } from './question-matcher.ts';
import { writeAnswer } from './simulated-answers.ts';

export function createSimulatedProvider(shop: ShopData): ChatProvider {
  return {
    mode: 'simulated',
    async answer({ message }) {
      return { text: writeAnswer(matchQuestion(message, shop), shop) };
    },
  };
}
