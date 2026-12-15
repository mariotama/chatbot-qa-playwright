import type { GeminiConfig } from '../config.ts';

const CHECK_TIME_LIMIT_MS = 10_000;

/**
 * Asks Gemini about the model before the server listens, so that a wrong key or model stops the
 * start instead of failing every question. A check that cannot run only warns: the runs then show
 * the problem (spec 004).
 *
 * @throws {Error} if Gemini rejects the key, the request or the model
 */
export async function checkGeminiKey({ apiKey, model, apiUrl }: GeminiConfig): Promise<void> {
  let status: number;
  try {
    const response = await fetch(`${apiUrl}/v1beta/models/${encodeURIComponent(model)}`, {
      headers: { 'x-goog-api-key': apiKey },
      signal: AbortSignal.timeout(CHECK_TIME_LIMIT_MS),
    });
    status = response.status;
    await response.body?.cancel();
  } catch {
    console.warn('Warning: the Gemini key could not be checked. The server starts anyway.');
    return;
  }

  if (status === 200) {
    return;
  }
  // The docs list 401 for a bad key, the API has also answered 400 for one, and a malformed model
  // name can give 400 too.
  if (status === 400 || status === 401 || status === 403) {
    throw new Error('Gemini rejected the key or the request. Check GEMINI_API_KEY and GEMINI_MODEL.');
  }
  if (status === 404) {
    throw new Error('Gemini does not know the model in GEMINI_MODEL.');
  }
  console.warn(`Warning: the Gemini key could not be checked (status ${status}). The server starts anyway.`);
}
