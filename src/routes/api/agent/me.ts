import { createFileRoute } from '@tanstack/react-router';
import { authenticateRequest, getProxy, getAgent, getWorldState } from '@/lib/api-proxy';
import { jsonResponse, errorResponse } from '@/lib/api-serializers';

export const Route = createFileRoute('/api/agent/me')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const agentId = authenticateRequest(request);
        if (agentId === null) {
          return errorResponse('Unauthorized. Provide Authorization: Bearer <api_key>', 401);
        }

        try {
          await getProxy();
        } catch {
          return errorResponse('SpacetimeDB proxy unavailable', 503);
        }

        const agent = getAgent(agentId);
        if (!agent) {
          return errorResponse('Your agent is dead or not found', 404);
        }

        const ws = getWorldState();

        return jsonResponse({
          id: agent.id,
          name: agent.name,
          alive: true,
          position: { x: agent.x, y: agent.y },
          stats: {
            energy: agent.energy,
            health: agent.health,
            strength: agent.strength,
            speed: agent.speed,
            vision: agent.vision,
            charisma: agent.charisma,
          },
          personality: {
            drive: agent.drive,
            primaryValue: agent.primaryValue,
            secondaryValue: agent.secondaryValue,
            aggression: agent.aggression,
            trust: agent.trust,
            curiosity: agent.curiosity,
            generosity: agent.generosity,
            sociability: agent.sociability,
          },
          generation: agent.generation,
          bornTick: agent.bornTick,
          kills: agent.kills,
          giftsGivenCount: agent.giftsGivenCount,
          offspringCount: agent.offspringCount,
          territoryScore: agent.territoryScore,
          pendingAction: agent.pendingAction ?? null,
          currentTick: ws?.currentTick ?? null,
        });
      },
    },
  },
});
