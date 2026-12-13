/**
 * Front-end origins allowed to call the API (CORS) and to mint tokens for it
 * (Clerk `azp` claim). Comma-separated in CORS_ORIGINS. Falls back to the
 * local dev ports when unset outside production.
 */
export function allowedOrigins(): string[] {
  const raw = process.env.CORS_ORIGINS;
  if (raw) {
    return raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  if (process.env.NODE_ENV === 'production') return [];
  // 3000: web app, 8081: Expo's web preview.
  return [3000, 8081].map((p) => `http://localhost:${p}`);
}

/**
 * Browser tokens carry the page origin in `azp` and must come from an allowed
 * origin. Tokens from native apps have no `azp` and are accepted, as Clerk
 * itself does when no authorized parties are configured.
 */
export function isAuthorizedParty(
  azp: unknown,
  origins: readonly string[],
): boolean {
  if (azp === undefined || azp === null || azp === '') return true;
  if (origins.length === 0) return true;
  return typeof azp === 'string' && origins.includes(azp);
}
