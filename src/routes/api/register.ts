import { createFileRoute } from '@tanstack/react-router';
import { generateApiKey, hashApiKey } from '@/lib/api-auth';
import { getProxy, resolveApiKey } from '@/lib/api-proxy';
import { jsonResponse, errorResponse } from '@/lib/api-serializers';
import { allowRequest, clientIp } from '@/lib/rate-limit';

// Letters, digits, spaces, hyphens, underscores: safe for every UI surface.
const NAME_PATTERN = /^[A-Za-z0-9 _-]{1,32}$/;

const REGISTRATIONS_PER_IP = 5;
const REGISTRATION_WINDOW_MS = 60 * 60 * 1000; // 1 hour

export const Route = createFileRoute('/api/register')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const ip = clientIp(request);
        if (!allowRequest(`register:${ip}`, REGISTRATIONS_PER_IP, REGISTRATION_WINDOW_MS)) {
          return errorResponse(
            `Rate limit: max ${REGISTRATIONS_PER_IP} registrations per hour per IP`,
            429
          );
        }

        let body: any;
        try {
          body = await request.json();
        } catch {
          return errorResponse('Invalid JSON body', 400);
        }

        const rawName = body?.name;
        if (typeof rawName !== 'string' || rawName.trim().length === 0) {
          return errorResponse('Missing or empty "name" field', 400);
        }
        const name = rawName.trim();
        if (!NAME_PATTERN.test(name)) {
          return errorResponse(
            'Name must be 1-32 characters: letters, digits, spaces, hyphens, underscores',
            400
          );
        }

        const apiKey = generateApiKey();
        const keyHash = hashApiKey(apiKey);

        try {
          const conn = await getProxy();
          conn.reducers.apiRegisterAgent({ name, keyHash });
        } catch (err) {
          console.error('[api/register] Failed to call reducer:', err);
          return errorResponse('Failed to register agent. SpacetimeDB may be unavailable.', 503);
        }

        // Wait briefly for the subscription to reflect the new api_key row
        const agentId = await waitForApiKey(keyHash, 5000);
        if (agentId === null) {
          return jsonResponse({
            api_key: apiKey,
            agent_id: null,
            message: 'Agent registered. ID will be available shortly via GET /api/agent/me.',
          }, 202);
        }

        return jsonResponse({
          agent_id: agentId.toString(),
          api_key: apiKey,
        }, 201);
      },
    },
  },
});

/** Poll the subscription cache for the api_key row to appear. */
async function waitForApiKey(keyHash: string, timeoutMs: number): Promise<bigint | null> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const agentId = resolveApiKey(keyHash);
    if (agentId !== null) return agentId;
    await new Promise((r) => setTimeout(r, 200));
  }
  return null;
}
