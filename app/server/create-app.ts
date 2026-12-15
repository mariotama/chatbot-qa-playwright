import express from 'express';
import type { Express } from 'express';
import { join } from 'node:path';
import type { HealthResponse } from '../shared/api-contract.ts';
import { ApiError, handleError } from './api-error.ts';
import { createChatRoute } from './chat-route.ts';
import type { ChatProvider } from './providers/chat-provider.ts';

export function createApp(provider: ChatProvider, answerTimeLimitMs: number): Express {
  const app = express();
  app.disable('x-powered-by');

  app.get('/api/health', (_request, response) => {
    const health: HealthResponse = { status: 'ok', mode: provider.mode };
    if (provider.model !== undefined) {
      health.model = provider.model;
    }
    response.json(health);
  });

  app.use('/api/chat', createChatRoute(provider, answerTimeLimitMs));

  app.use('/api', () => {
    throw new ApiError('NOT_FOUND');
  });

  // Only the page script is compiled, and dist/shared is never served.
  const root = join(import.meta.dirname, '..', '..');
  app.use(express.static(join(root, 'app', 'client', 'public')));
  app.use(express.static(join(root, 'dist', 'client')));

  app.use(handleError);
  return app;
}
