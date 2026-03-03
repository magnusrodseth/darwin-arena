import { createFileRoute } from '@tanstack/react-router';
import { authenticateRequest, getProxy, getAgent, getWorldState } from '@/lib/api-proxy';
import { jsonResponse, errorResponse } from '@/lib/api-serializers';

export const Route = createFileRoute('/api/agent/act')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const agentId = authenticateRequest(request);
        if (agentId === null) {
          return errorResponse('Unauthorized. Provide Authorization: Bearer <api_key>', 401);
        }

        // Ensure proxy is connected
        try {
          await getProxy();
        } catch {
          return errorResponse('SpacetimeDB proxy unavailable', 503);
        }

        const agent = getAgent(agentId);
        if (!agent) {
          return errorResponse('Your agent is dead or not found', 404);
        }

        let body: any;
        try {
          body = await request.json();
        } catch {
          return errorResponse('Invalid JSON body', 400);
        }

        // Build action JSON — accept both direct action format and nested
        const actionObj = body?.action ? body : body?.actionJson ? JSON.parse(body.actionJson) : null;
        if (!actionObj || typeof actionObj.action !== 'string') {
          return errorResponse(
            'Invalid action. Send e.g. { "action": "move", "direction": "N" }',
            400
          );
        }

        // Convert string IDs to numbers for the server-side parseAction
        const actionJson = JSON.stringify(actionObj);

        try {
          const conn = await getProxy();
          conn.reducers.submitAction({ agentId: agent.id, actionJson });
        } catch (err) {
          console.error('[api/agent/act] Reducer call failed:', err);
          return errorResponse('Failed to submit action', 500);
        }

        const ws = getWorldState();
        return jsonResponse({
          ok: true,
          tick: ws?.currentTick?.toString() ?? null,
        });
      },
    },
  },
});
