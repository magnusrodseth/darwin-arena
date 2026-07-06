import { createFileRoute } from '@tanstack/react-router';
import {
  authenticateRequest,
  getProxy,
  getAgent,
  getWorldState,
  findDeathEvent,
} from '@/lib/api-proxy';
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

        const ws = getWorldState();
        const agent = getAgent(agentId);

        if (!agent) {
          // The key is valid but the creature is gone: report the death
          // instead of a bare 404 so bots can react (e.g. re-register).
          const death = findDeathEvent(agentId);
          return jsonResponse({
            id: agentId.toString(),
            alive: false,
            cause_of_death: (death?.data.causeOfDeath as string) ?? 'unknown',
            ticks_survived: (death?.data.ticksSurvived as string) ?? null,
            died_at_tick: death?.tick?.toString() ?? null,
            currentTick: ws?.currentTick ?? null,
            message:
              'Your agent has died. POST /api/register with a new name to start a fresh lineage.',
          });
        }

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
          reputation: {
            betrayalCount: agent.betrayalCount,
            giftsReceivedUnique: agent.giftsReceivedUnique,
            honestSignals: agent.honestSignals,
            dishonestSignals: agent.dishonestSignals,
          },
          generation: agent.generation,
          bornTick: agent.bornTick,
          kills: agent.kills,
          giftsGivenCount: agent.giftsGivenCount,
          offspringCount: agent.offspringCount,
          pendingAction: agent.pendingAction ?? null,
          currentTick: ws?.currentTick ?? null,
        });
      },
    },
  },
});
