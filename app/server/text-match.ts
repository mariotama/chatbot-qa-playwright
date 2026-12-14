/** Tells whether a text contains a term as whole words, in singular or with a simple plural. */
export function mentions(text: string, term: string): boolean {
  const words = term.trim().split(/\s+/).map(RegExp.escape).join('[\\s-]+');
  return new RegExp(`(?<![\\p{L}\\p{N}])${words}(?:e?s)?(?![\\p{L}\\p{N}])`, 'iu').test(text);
}
