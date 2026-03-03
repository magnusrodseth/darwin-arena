import type { TickCtx, TickState } from './types';
import { updateAgent, updateTile, tileKey } from './state';
import {
  isDead,
  calculateCarrion,
  determineCauseOfDeath,
} from '../domain/death';

export function processDeaths(ctx: TickCtx, state: TickState): void {
  const agentsToRemove: string[] = [];
  const deletedFromDb = new Set<string>();

  for (const [id, a] of state.agentById) {
    if (!isDead(a.energy, a.health)) continue;

    const carrion = calculateCarrion(Math.max(0, a.energy));
    const attacker = state.lastAttacker.get(id);
    const cause = determineCauseOfDeath(
      a.energy,
      a.health,
      attacker ? Number(attacker) : undefined
    );

    // Place carrion on tile
    if (carrion > 0) {
      const tileRow = state.tileByPos.get(tileKey(a.x, a.y));
      if (tileRow) {
        updateTile(ctx, state, tileRow, {
          carrionEnergy: tileRow.carrionEnergy + carrion,
        });
      }
    }

    // Credit kills to attacker (skip if attacker already died this tick)
    if (attacker && !deletedFromDb.has(attacker.toString())) {
      const attackerAgent = state.agentById.get(attacker.toString());
      if (attackerAgent) {
        updateAgent(ctx, state, attacker.toString(), {
          kills: attackerAgent.kills + 1,
        });
      }
    }

    // Move to dead_agent
    ctx.db.deadAgent.insert({
      id: a.id,
      name: a.name,
      x: a.x,
      y: a.y,
      strength: a.strength,
      speed: a.speed,
      vision: a.vision,
      charisma: a.charisma,
      bornTick: a.bornTick,
      deathTick: state.nextTick,
      causeOfDeath: cause,
      ticksSurvived: state.nextTick - a.bornTick,
      generation: a.generation,
      parentAId: a.parentAId,
      parentBId: a.parentBId,
      controllerId: a.controllerId,
      kills: a.kills,
      giftsGivenCount: a.giftsGivenCount,
      offspringCount: a.offspringCount,
      finalEnergy: a.energy,
      // Personality — frozen at death
      aggression: a.aggression,
      trust: a.trust,
      curiosity: a.curiosity,
      generosity: a.generosity,
      sociability: a.sociability,
      primaryValue: a.primaryValue,
      secondaryValue: a.secondaryValue,
      drive: a.drive,
      memoryPrompt: a.memoryPrompt,
      // Reputation — frozen at death
      betrayalCount: a.betrayalCount,
      giftsReceivedUnique: a.giftsReceivedUnique,
      honestSignals: a.honestSignals,
      dishonestSignals: a.dishonestSignals,
      // NPC fauna
      npcType: a.npcType,
      hiveId: a.hiveId,
    });

    // Insert death event
    ctx.db.deathEvent.insert({
      id: 0n,
      tick: state.currentTick,
      agentId: a.id,
      agentName: a.name,
      causeOfDeath: cause,
      x: a.x,
      y: a.y,
      ticksSurvived: state.nextTick - a.bornTick,
      carrionDropped: carrion,
    });

    // Delete from agent table
    ctx.db.agent.id.delete(a.id);
    agentsToRemove.push(id);
    deletedFromDb.add(id);
    state.deathCount++;

    // Update continent agent count
    const cont = ctx.db.continent.id.find(a.continentId);
    if (cont && cont.agentCount > 0) {
      ctx.db.continent.id.update({ ...cont, agentCount: cont.agentCount - 1 });
    }
  }

  // Remove dead agents from lookup
  for (const id of agentsToRemove) {
    state.agentById.delete(id);
  }
}
