import express from 'express';
import type { Express } from 'express';
import { join } from 'node:path';
import type { HealthResponse } from '../shared/api-contract.ts';
import { ApiError, handleError } from './api-error.ts';
import { createChatRoute } from './chat-route.ts';
import { requireLocalHost, securityHeaders } from './local-only.ts';
import type { ChatProvider } from './providers/chat-provider.ts';

export function createApp(provider: ChatProvider, answerTimeLimitMs: number): Express {
  const app = express();
  app.disable('x-powered-by');
  // First, so every response the app sends has the headers, the refusal of a host included.
  app.use(securityHeaders);
  app.use(requireLocalHost);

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
  // A directory redirect of serve-static sets its own Content-Security-Policy, replacing ours.
  app.use(express.static(join(root, 'app', 'client', 'public'), { redirect: false }));
  app.use(express.static(join(root, 'dist', 'client'), { redirect: false }));

  // Every other path. Express's own final handler would answer it with a policy that replaces ours.
  app.use(() => {
    throw new ApiError('NOT_FOUND');
  });

  app.use(handleError);
  return app;
}
