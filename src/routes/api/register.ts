import { createFileRoute } from '@tanstack/react-router';
import { generateApiKey, hashApiKey } from '@/lib/api-auth';
import { getProxy, resolveApiKey } from '@/lib/api-proxy';
import { jsonResponse, errorResponse } from '@/lib/api-serializers';

export const Route = createFileRoute('/api/register')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let body: any;
        try {
          body = await request.json();
        } catch {
          return errorResponse('Invalid JSON body', 400);
        }

        const name = body?.name;
        if (typeof name !== 'string' || name.trim().length === 0) {
          return errorResponse('Missing or empty "name" field', 400);
        }
        if (name.length > 32) {
          return errorResponse('Name must be 32 characters or fewer', 400);
        }

        const apiKey = generateApiKey();
        const keyHash = hashApiKey(apiKey);

        try {
          const conn = await getProxy();
          conn.reducers.apiRegisterAgent({ name: name.trim(), keyHash });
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
