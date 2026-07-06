/**
 * NPC AI decision engine.
 * Runs server-side each tick to compute actions for all NPC agents.
 */
import type { TickCtx, TickState, AgentRow } from './types';
import { updateAgent } from './state';
import { chebyshevDistance } from '../domain/spatial';
import { getEffectiveVision } from '../domain/day-night';
import type { Direction, AgentAction, DayNight } from '../domain/types';

const ALL_DIRECTIONS: Direction[] = ['N', 'S', 'E', 'W', 'NE', 'NW', 'SE', 'SW'];

interface Perception {
  nearbyAgents: AgentRow[];
  adjacentAgents: AgentRow[];
  visibleFood: Array<{ x: number; y: number }>;
  visibleCarrion: Array<{ x: number; y: number }>;
  onFood: boolean;
  onCarrion: boolean;
}

function perceive(agent: AgentRow, state: TickState): Perception {
  const nearbyAgents: AgentRow[] = [];
  const adjacentAgents: AgentRow[] = [];

  // At night every creature sees half as far — ambushes become possible.
  const vision = getEffectiveVision(
    agent.vision,
    state.worldState.dayNight as DayNight
  );

  for (const other of state.agentById.values()) {
    if (other.id === agent.id) continue;
    const dist = chebyshevDistance(agent, other);
    if (dist <= vision) nearbyAgents.push(other);
    if (dist <= 1) adjacentAgents.push(other);
  }

  const visibleFood: Array<{ x: number; y: number }> = [];
  const visibleCarrion: Array<{ x: number; y: number }> = [];
  let onFood = false;
  let onCarrion = false;

  for (const tile of state.tileByPos.values()) {
    const dist = chebyshevDistance(agent, tile);
    if (dist === 0) {
      if (tile.foodAvailable) onFood = true;
      if (tile.carrionEnergy > 0) onCarrion = true;
    }
    if (dist <= vision) {
      if (tile.foodAvailable) visibleFood.push({ x: tile.x, y: tile.y });
      if (tile.carrionEnergy > 0) visibleCarrion.push({ x: tile.x, y: tile.y });
    }
  }

  return { nearbyAgents, adjacentAgents, visibleFood, visibleCarrion, onFood, onCarrion };
}

/** Pick the direction from `from` toward `to`. */
function directionToward(from: { x: number; y: number }, to: { x: number; y: number }): Direction {
  const dx = Math.sign(to.x - from.x);
  const dy = Math.sign(to.y - from.y);
  if (dx === 0 && dy === -1) return 'N';
  if (dx === 0 && dy === 1) return 'S';
  if (dx === 1 && dy === 0) return 'E';
  if (dx === -1 && dy === 0) return 'W';
  if (dx === 1 && dy === -1) return 'NE';
  if (dx === -1 && dy === -1) return 'NW';
  if (dx === 1 && dy === 1) return 'SE';
  if (dx === -1 && dy === 1) return 'SW';
  return 'N'; // fallback
}

/** Pick the direction away from `from` toward safety (opposite of threat). */
function directionAway(from: { x: number; y: number }, threat: { x: number; y: number }): Direction {
  const dx = Math.sign(from.x - threat.x);
  const dy = Math.sign(from.y - threat.y);
  if (dx === 0 && dy === 0) return 'N';
  return directionToward({ x: 0, y: 0 }, { x: dx, y: dy });
}

function nearest<T extends { x: number; y: number }>(
  from: { x: number; y: number },
  targets: T[]
): T | null {
  let best: T | null = null;
  let bestDist = Infinity;
  for (const t of targets) {
    const d = chebyshevDistance(from, t);
    if (d < bestDist) {
      bestDist = d;
      best = t;
    }
  }
  return best;
}

function weakest(agents: AgentRow[]): AgentRow | null {
  let best: AgentRow | null = null;
  for (const a of agents) {
    if (!best || a.strength < best.strength) best = a;
  }
  return best;
}

/** Deterministic pseudo-random direction from tick + agentId */
function pseudoRandomDirection(tick: bigint, agentId: bigint): Direction {
  const idx = Number((tick + agentId) % BigInt(ALL_DIRECTIONS.length));
  return ALL_DIRECTIONS[idx];
}

// ── Decision Trees ──

/** Below this energy, eating beats resting: rest is a net energy sink. */
const HUNGER_THRESHOLD = 35;

function grazerDecision(agent: AgentRow, perc: Perception, state: TickState): AgentAction | null {
  // Forage if on food tile — always takes priority, even when health is low
  // (eating is the only way to survive starvation; resting without food is a death spiral)
  if (perc.onFood || perc.onCarrion) return { action: 'forage' };

  // Flee threats (strength >= self+3) — dying to a predator beats any plan
  const threat = perc.nearbyAgents.find(a => a.strength >= agent.strength + 3);
  if (threat) return { action: 'move', direction: directionAway(agent, threat) };

  // Rest if low health — but never while hungry (resting costs energy)
  if (agent.health < 30 && agent.energy >= HUNGER_THRESHOLD) return { action: 'rest' };

  // Seek nearest visible food
  const food = nearest(agent, perc.visibleFood);
  if (food) return { action: 'move', direction: directionToward(agent, food) };

  // Breed if energy >= 70 and adjacent grazer with energy >= 70
  if (agent.energy >= 70) {
    const partner = perc.adjacentAgents.find(
      a => a.npcType === 'grazer' && a.energy >= 70
    );
    if (partner) return { action: 'breed', partnerId: partner.id };
  }

  // Flock — move toward nearest grazer
  const flock = nearest(
    agent,
    perc.nearbyAgents.filter(a => a.npcType === 'grazer')
  );
  if (flock) return { action: 'move', direction: directionToward(agent, flock) };

  // Wander
  return { action: 'move', direction: pseudoRandomDirection(state.currentTick, agent.id) };
}

function predatorDecision(agent: AgentRow, perc: Perception, state: TickState): AgentAction | null {
  // Forage carrion if available — takes priority over resting to prevent death spiral
  if (perc.onCarrion) return { action: 'forage' };

  // A starving predator swallows its pride and eats plants: without this
  // fallback, predators with no prey in sight patrol until they die, and
  // predator starvation dominated the death statistics.
  const starving = agent.energy < HUNGER_THRESHOLD;
  if (starving && perc.onFood) return { action: 'forage' };

  // Rest if low health — but never while hungry (resting costs energy)
  if (agent.health < 25 && !starving) return { action: 'rest' };

  // Attack weakest adjacent agent with strength < self-2 (prefer grazers)
  const preyAdj = perc.adjacentAgents.filter(a => a.strength < agent.strength - 2);
  if (preyAdj.length > 0) {
    const grazers = preyAdj.filter(a => a.npcType === 'grazer');
    const target = weakest(grazers.length > 0 ? grazers : preyAdj);
    if (target) return { action: 'attack', targetId: target.id };
  }

  // Hunt — move toward weakest visible prey
  const prey = perc.nearbyAgents.filter(a => a.strength < agent.strength - 2);
  const huntTarget = weakest(prey);
  if (huntTarget) return { action: 'move', direction: directionToward(agent, huntTarget) };

  // No prey in sight and hungry: graze like everyone else
  if (starving) {
    const fallbackFood = nearest(agent, perc.visibleFood.concat(perc.visibleCarrion));
    if (fallbackFood) {
      return { action: 'move', direction: directionToward(agent, fallbackFood) };
    }
  }

  // Patrol — continue a consistent direction, change every 4-6 ticks
  const patrolCycle = Number(agent.id % 3n) + 4; // 4, 5, or 6
  const patrolDir = ALL_DIRECTIONS[Number((state.currentTick / BigInt(patrolCycle)) % BigInt(ALL_DIRECTIONS.length))];
  // Breed if energy >= 85 and adjacent predator
  if (agent.energy >= 85) {
    const partner = perc.adjacentAgents.find(
      a => a.npcType === 'predator' && a.energy >= 85
    );
    if (partner) return { action: 'breed', partnerId: partner.id };
  }

  return { action: 'move', direction: patrolDir };
}

function scavengerDecision(agent: AgentRow, perc: Perception, state: TickState): AgentAction | null {
  // Flee any adjacent agent
  if (perc.adjacentAgents.length > 0) {
    const threat = perc.adjacentAgents[0];
    return { action: 'move', direction: directionAway(agent, threat) };
  }

  // Forage carrion
  if (perc.onCarrion) return { action: 'forage' };

  // Seek nearest visible carrion
  const carrion = nearest(agent, perc.visibleCarrion);
  if (carrion) return { action: 'move', direction: directionToward(agent, carrion) };

  // Lurk near combat — move toward tile with 2+ agents
  const combatSpots = perc.nearbyAgents.filter(a => {
    const othersNearA = perc.nearbyAgents.filter(
      b => b.id !== a.id && chebyshevDistance(a, b) <= 1
    );
    return othersNearA.length >= 1; // a + at least 1 other = 2+ agents clustered
  });
  if (combatSpots.length > 0) {
    const spot = nearest(agent, combatSpots);
    if (spot) return { action: 'move', direction: directionToward(agent, spot) };
  }

  // Forage food (fallback)
  if (perc.onFood) return { action: 'forage' };

  // Breed
  if (agent.energy >= 70) {
    const partner = perc.adjacentAgents.find(
      a => a.npcType === 'scavenger' && a.energy >= 70
    );
    if (partner) return { action: 'breed', partnerId: partner.id };
  }

  // Wander
  return { action: 'move', direction: pseudoRandomDirection(state.currentTick, agent.id) };
}

function hiveDecision(
  agent: AgentRow,
  perc: Perception,
  state: TickState,
  packmates: AgentRow[],
  leader: AgentRow
): AgentAction | null {
  const isLeader = agent.id === leader.id;

  // Gift adjacent packmate with low energy
  if (agent.energy > 50) {
    const needyMate = perc.adjacentAgents.find(
      a => a.hiveId === agent.hiveId && a.npcType === 'hive' && a.energy < 30
    );
    if (needyMate) return { action: 'gift', targetId: needyMate.id, amount: 10 };
  }

  // Pack attack — leader picks adjacent non-hive target if pack strength > target * 1.5
  const totalPackStrength = packmates.reduce((sum, m) => sum + m.strength, 0);
  if (isLeader) {
    const target = perc.adjacentAgents.find(
      a => a.npcType !== 'hive' && totalPackStrength > a.strength * 1.5
    );
    if (target) return { action: 'attack', targetId: target.id };
  } else {
    // Follower: attack same target as leader if leader is attacking and target is adjacent
    if (leader.pendingAction) {
      try {
        const leaderAction = JSON.parse(leader.pendingAction);
        if (leaderAction.action === 'attack') {
          const targetId = BigInt(leaderAction.targetId);
          const adjTarget = perc.adjacentAgents.find(a => a.id === targetId);
          if (adjTarget) return { action: 'attack', targetId };
        }
      } catch { /* ignore parse errors */ }
    }
  }

  // Follow leader if > 2 tiles away
  if (!isLeader && chebyshevDistance(agent, leader) > 2) {
    return { action: 'move', direction: directionToward(agent, leader) };
  }

  // Everyone eats what they stand on; hungry followers also seek food
  // instead of resting themselves to death two tiles from a meal.
  if (perc.onFood || perc.onCarrion) return { action: 'forage' };
  if (isLeader || agent.energy < HUNGER_THRESHOLD) {
    const food = nearest(agent, perc.visibleFood);
    if (food) return { action: 'move', direction: directionToward(agent, food) };
  }

  // Breed if pack < 5 members
  if (packmates.length < 5 && agent.energy >= 80) {
    const partner = perc.adjacentAgents.find(
      a => a.hiveId === agent.hiveId && a.npcType === 'hive' && a.energy >= 80
    );
    if (partner) return { action: 'breed', partnerId: partner.id };
  }

  // Leader wanders, followers rest
  if (isLeader) {
    return { action: 'move', direction: pseudoRandomDirection(state.currentTick, agent.id) };
  }
  return { action: 'rest' };
}

// ── Main Entry Point ──

export function computeNpcActions(ctx: TickCtx, state: TickState): void {
  // Pre-group hive agents by hiveId for leader lookup
  const hiveGroups = new Map<string, AgentRow[]>();
  const sortedNpcIds: bigint[] = [];

  for (const agent of state.agentById.values()) {
    if (!agent.npcType) continue;
    sortedNpcIds.push(agent.id);
    if (agent.npcType === 'hive' && agent.hiveId !== undefined) {
      const key = agent.hiveId.toString();
      const group = hiveGroups.get(key) || [];
      group.push(agent);
      hiveGroups.set(key, group);
    }
  }

  // Sort by ID so hive followers can read leader's pending action
  sortedNpcIds.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

  for (const npcId of sortedNpcIds) {
    const agent = state.agentById.get(npcId.toString());
    if (!agent || !agent.npcType) continue;
    // Skip agents that already have a pending action (player-submitted or already set)
    if (agent.pendingAction) continue;

    const perc = perceive(agent, state);
    let action: AgentAction | null = null;

    switch (agent.npcType) {
      case 'grazer':
        action = grazerDecision(agent, perc, state);
        break;
      case 'predator':
        action = predatorDecision(agent, perc, state);
        break;
      case 'scavenger':
        action = scavengerDecision(agent, perc, state);
        break;
      case 'hive': {
        const packmates = agent.hiveId !== undefined
          ? (hiveGroups.get(agent.hiveId.toString()) || [])
          : [agent];
        // Leader = lowest ID in pack
        const leader = packmates.reduce((min, m) => (m.id < min.id ? m : min), packmates[0]);
        action = hiveDecision(agent, perc, state, packmates, leader);
        break;
      }
    }

    if (!action) continue;

    // Write pendingAction on agent and push to actionGroups
    const actionJson = JSON.stringify(action, (_k, v) =>
      typeof v === 'bigint' ? v.toString() : v,
    );
    updateAgent(ctx, state, agent.id.toString(), { pendingAction: actionJson });

    const actionType = action.action;
    if (!state.actionGroups[actionType]) {
      state.actionGroups[actionType] = [];
    }
    state.actionGroups[actionType].push({
      agentId: Number(agent.id),
      action,
    });
  }
}
