import type { RequestHandler } from 'express';
import { ApiError } from './api-error.ts';

/**
 * Two headers on every response (spec 009). Neither controls scripts: the decision of 2026-12-15
 * keeps any policy on scripts, styles or loads out of the app, so the P6 checks can still fail.
 */
export const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy': "frame-ancestors 'none'",
} as const;

// The whole value must match, so a name that only starts like a local one is refused.
const LOCAL_HOST = /^(?:127\.0\.0\.1|localhost)(?::\d{1,5})?$/i;

/**
 * Whether a raw Host header names this machine. A rebinding attack needs a name of its own, so the
 * port is not checked. Not `request.hostname`, which reads X-Forwarded-Host when `trust proxy` is set,
 * and not a URL parser, which reads `localhost:3000@evil.example` as a user name and a host.
 */
export function isLocalHost(host: string | undefined): boolean {
  return host !== undefined && LOCAL_HOST.test(host);
}

export const securityHeaders: RequestHandler = (_request, response, next) => {
  response.set(SECURITY_HEADERS);
  next();
};

/** Refuses a request for another name before it reaches anything else, the provider included. */
export const requireLocalHost: RequestHandler = (request, _response, next) => {
  if (!isLocalHost(request.headers.host)) {
    throw new ApiError('FORBIDDEN_HOST');
  }
  next();
};
