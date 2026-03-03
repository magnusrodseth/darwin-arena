/** Convert a value to JSON-safe form: BigInt → string, Identity → hex string. */
export function toJsonSafe(obj: unknown): unknown {
  if (obj === null || obj === undefined) return obj;
  if (typeof obj === 'bigint') return obj.toString();
  if (typeof obj === 'object' && 'toHexString' in obj && typeof (obj as any).toHexString === 'function') {
    return (obj as any).toHexString();
  }
  if (obj instanceof Date) return obj.toISOString();
  if (typeof obj === 'object' && 'microsSinceUnixEpoch' in obj) {
    return new Date(Number((obj as any).microsSinceUnixEpoch / 1000n)).toISOString();
  }
  if (Array.isArray(obj)) return obj.map(toJsonSafe);
  if (typeof obj === 'object') {
    const result: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(obj as Record<string, unknown>)) {
      result[key] = toJsonSafe(val);
    }
    return result;
  }
  return obj;
}

/** Return a JSON Response with BigInt-safe serialization. */
export function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(toJsonSafe(data)), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

/** Return a JSON error response. */
export function errorResponse(message: string, status = 400): Response {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
