import type { TickCtx, TickState, AgentRow } from './types';
import { updateAgent, updateTile, tileKey } from './state';
import {
  isDead,
  calculateCarrion,
  determineCauseOfDeath,
} from '../domain/death';
import { logWorldEvent } from './world-events';

/**
 * Kill a single agent: drop carrion, archive to dead_agent, emit events,
 * remove from the live table and tick state. `cause` overrides the derived
 * cause of death (used by world contraction).
 */
export function killAgent(
  ctx: TickCtx,
  state: TickState,
  a: AgentRow,
  cause: string
): void {
  const id = a.id.toString();
  const carrion = calculateCarrion(Math.max(0, a.energy));
  const ticksSurvived = state.nextTick - a.bornTick;

  // Place carrion on tile
  if (carrion > 0) {
    const tileRow = state.tileByPos.get(tileKey(a.x, a.y));
    if (tileRow) {
      updateTile(ctx, state, tileRow, {
        carrionEnergy: tileRow.carrionEnergy + carrion,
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
    ticksSurvived,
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

  // Insert death event (transient spectator feed)
  ctx.db.deathEvent.insert({
    id: 0n,
    tick: state.currentTick,
    agentId: a.id,
    agentName: a.name,
    causeOfDeath: cause,
    x: a.x,
    y: a.y,
    ticksSurvived,
    carrionDropped: carrion,
  });

  // Notable deaths go to the persistent world_event log
  if (!a.npcType) {
    logWorldEvent(
      ctx,
      state.nextTick,
      'player_death',
      `${a.name} died (${cause}) after surviving ${ticksSurvived} ticks.`,
      { x: a.x, y: a.y, primaryAgentId: a.id }
    );
  } else if (a.kills >= 5) {
    logWorldEvent(
      ctx,
      state.nextTick,
      'notable_death',
      `${a.name}, slayer of ${a.kills}, has fallen (${cause}).`,
      { x: a.x, y: a.y, primaryAgentId: a.id }
    );
  }

  // Delete from agent table and tick state
  ctx.db.agent.id.delete(a.id);
  state.agentById.delete(id);
  state.deathCount++;

  // Update continent agent count
  const cont = ctx.db.continent.id.find(a.continentId);
  if (cont && cont.agentCount > 0) {
    ctx.db.continent.id.update({ ...cont, agentCount: cont.agentCount - 1 });
  }
}

export function processDeaths(ctx: TickCtx, state: TickState): void {
  const dead: AgentRow[] = [];
  for (const a of state.agentById.values()) {
    if (isDead(a.energy, a.health)) dead.push(a);
  }

  const deadIds = new Set(dead.map((a) => a.id.toString()));

  for (const a of dead) {
    const attacker = state.lastAttacker.get(a.id.toString());
    const cause = determineCauseOfDeath(
      a.energy,
      a.health,
      attacker ? Number(attacker) : undefined
    );

    // Credit kills to attacker (skip if attacker also died this tick)
    if (attacker && !deadIds.has(attacker.toString())) {
      const attackerAgent = state.agentById.get(attacker.toString());
      if (attackerAgent) {
        updateAgent(ctx, state, attacker.toString(), {
          kills: attackerAgent.kills + 1,
        });
      }
    }

    killAgent(ctx, state, a, cause);
  }
}
