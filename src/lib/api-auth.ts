import { createHash, randomBytes } from 'node:crypto';

const API_KEY_PREFIX = 'da_';

/** Generate a random API key: `da_` + 32 hex chars (16 random bytes). */
export function generateApiKey(): string {
  return API_KEY_PREFIX + randomBytes(16).toString('hex');
}

/** SHA-256 hash of an API key, returned as hex string. */
export function hashApiKey(key: string): string {
  return createHash('sha256').update(key).digest('hex');
}

/** Extract and validate a Bearer token from a request's Authorization header. */
export function extractBearerToken(request: Request): string | null {
  const auth = request.headers.get('Authorization');
  if (!auth) return null;
  const parts = auth.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer') return null;
  const token = parts[1];
  if (!token.startsWith(API_KEY_PREFIX)) return null;
  return token;
}
