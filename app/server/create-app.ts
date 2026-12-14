import express from 'express';
import type { Express } from 'express';
import type { HealthResponse } from '../shared/api-contract.ts';
import { ApiError, handleError } from './api-error.ts';
import type { AppConfig } from './config.ts';

export function createApp(config: AppConfig): Express {
  const app = express();
  app.disable('x-powered-by');

  app.get('/api/health', (_request, response) => {
    response.json({ status: 'ok', mode: config.mode } satisfies HealthResponse);
  });

  app.use('/api', () => {
    throw new ApiError('NOT_FOUND');
  });

  app.use(handleError);
  return app;
}
