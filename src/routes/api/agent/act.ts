import { createFileRoute } from '@tanstack/react-router';
import { authenticateRequest, getProxy, getAgent, getWorldState } from '@/lib/api-proxy';
import { jsonResponse, errorResponse } from '@/lib/api-serializers';
import { validateAction } from '@/lib/action-validation';
import { allowRequest } from '@/lib/rate-limit';

// The world resolves one action per 5s tick; 10 requests per 5s is generous
// (last write wins) while bounding abuse.
const ACTS_PER_WINDOW = 10;
const ACT_WINDOW_MS = 5_000;

export const Route = createFileRoute('/api/agent/act')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const agentId = authenticateRequest(request);
        if (agentId === null) {
          return errorResponse('Unauthorized. Provide Authorization: Bearer <api_key>', 401);
        }

        if (!allowRequest(`act:${agentId}`, ACTS_PER_WINDOW, ACT_WINDOW_MS)) {
          return errorResponse(
            `Rate limit: max ${ACTS_PER_WINDOW} action submissions per ${ACT_WINDOW_MS / 1000}s. ` +
              'Only the last action before each tick counts.',
            429
          );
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

        // Accept both the direct action format and a nested actionJson string
        let actionObj: unknown = null;
        if (body && typeof body.action === 'string') {
          actionObj = body;
        } else if (body && typeof body.actionJson === 'string') {
          try {
            actionObj = JSON.parse(body.actionJson);
          } catch {
            return errorResponse('actionJson is not valid JSON', 400);
          }
        }
        if (actionObj === null) {
          return errorResponse(
            'Invalid action. Send e.g. { "action": "move", "direction": "N" }',
            400
          );
        }

        const validation = validateAction(actionObj);
        if (!validation.ok) {
          return errorResponse(validation.error, 400);
        }

        const actionJson = JSON.stringify(validation.normalized);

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
          accepted_action: validation.normalized,
          tick: ws?.currentTick?.toString() ?? null,
        });
      },
    },
  },
});
