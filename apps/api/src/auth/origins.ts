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
  return [3000, 3001, 3010, 3020, 3030, 3040].map(
    (p) => `http://localhost:${p}`,
  );
}
