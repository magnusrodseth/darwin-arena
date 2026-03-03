import { createFileRoute } from '@tanstack/react-router';
import {
  authenticateRequest,
  getProxy,
  getAgent,
  getWorldState,
  getNearbyTiles,
  getNearbyAgents,
} from '@/lib/api-proxy';
import { jsonResponse, errorResponse } from '@/lib/api-serializers';

export const Route = createFileRoute('/api/agent/world')({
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
        const vision = agent.vision;

        const nearbyTiles = getNearbyTiles(agent.x, agent.y, vision).map((t) => ({
          x: t.x,
          y: t.y,
          tileType: t.tileType,
          foodAvailable: t.foodAvailable,
          carrionEnergy: t.carrionEnergy,
        }));

        const nearbyAgents = getNearbyAgents(agent.x, agent.y, vision, agent.id).map((a) => ({
          id: a.id,
          name: a.name,
          x: a.x,
          y: a.y,
          health: a.health,
          strength: a.strength,
          speed: a.speed,
        }));

        return jsonResponse({
          tick: ws?.currentTick ?? null,
          dayNight: ws?.dayNight ?? null,
          season: ws?.season ?? null,
          population: ws?.totalAgentsAlive ?? null,
          your_position: { x: agent.x, y: agent.y },
          nearby_tiles: nearbyTiles,
          nearby_agents: nearbyAgents,
        });
      },
    },
  },
});
