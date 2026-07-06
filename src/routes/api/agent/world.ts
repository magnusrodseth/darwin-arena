import { createFileRoute } from '@tanstack/react-router';
import {
  authenticateRequest,
  getProxy,
  getAgent,
  getWorldState,
  getNearbyTiles,
  getNearbyAgents,
  getRecentEventsNear,
} from '@/lib/api-proxy';
import { jsonResponse, errorResponse } from '@/lib/api-serializers';

/** How many past ticks of nearby events a bot sees. */
const EVENT_LOOKBACK_TICKS = 20n;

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
          return errorResponse(
            'Your agent is dead. GET /api/agent/me for details, POST /api/register to start over.',
            404
          );
        }

        const ws = getWorldState();

        // Night halves vision for everyone: same rule the NPC AI uses.
        const isNight = ws?.dayNight === 'night';
        const vision = isNight
          ? Math.max(1, Math.floor(agent.vision / 2))
          : agent.vision;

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
          isNpc: a.npcType !== undefined && a.npcType !== null,
          npcType: a.npcType ?? null,
          reputation: {
            betrayalCount: a.betrayalCount,
            giftsReceivedUnique: a.giftsReceivedUnique,
            honestSignals: a.honestSignals,
            dishonestSignals: a.dishonestSignals,
          },
        }));

        const sinceTick =
          ws && ws.currentTick > EVENT_LOOKBACK_TICKS
            ? ws.currentTick - EVENT_LOOKBACK_TICKS
            : 0n;
        // Events carry slightly farther than sight so bots can react to
        // nearby drama (a scream in the dark is still audible).
        const eventRadius = Math.max(agent.vision * 2, 8);
        const recentEvents = getRecentEventsNear(
          agent.x,
          agent.y,
          eventRadius,
          sinceTick
        ).map((e) => ({
          type: e.type,
          tick: e.tick.toString(),
          x: e.x,
          y: e.y,
          ...e.data,
        }));

        return jsonResponse({
          tick: ws?.currentTick ?? null,
          dayNight: ws?.dayNight ?? null,
          season: ws?.season ?? null,
          population: ws?.totalAgentsAlive ?? null,
          effective_vision: vision,
          your_position: { x: agent.x, y: agent.y },
          nearby_tiles: nearbyTiles,
          nearby_agents: nearbyAgents,
          recent_events: recentEvents,
        });
      },
    },
  },
});
