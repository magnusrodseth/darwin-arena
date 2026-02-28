import { schema, table, t, SenderError } from 'spacetimedb/server';
import { ScheduleAt } from 'spacetimedb';

// ============================================================
// Core Tables
// NOTE: SpacetimeDB maincloud currently only supports ONE explicit
// index per table. We pick the most important index for each table
// and use .iter() + manual filtering for other query patterns.
// ============================================================

/** Global singleton (id=0). Tracks global game state. */
const worldState = table(
  { name: 'world_state', public: true },
  {
    id: t.u64().primaryKey(),
    currentTick: t.u64(),
    dayNight: t.string(),
    season: t.string(),
    totalAgentsAlive: t.u32(),
    totalAgentsEver: t.u64(),
    worldCreatedTick: t.u64(),
    rngSeed: t.u64(),
  }
);

/** Living agents. On death, row is deleted and copied to dead_agent. */
const agent = table(
  {
    name: 'agent',
    public: true,
    indexes: [
      { name: 'agent_chunk_x', algorithm: 'btree' as const, columns: ['chunkX'] },
    ],
  },
  {
    id: t.u64().primaryKey().autoInc(),
    name: t.string(),
    x: t.i32(),
    y: t.i32(),
    chunkX: t.i32(),
    chunkY: t.i32(),
    energy: t.i32(),
    health: t.i32(),
    strength: t.i32(),
    speed: t.i32(),
    vision: t.i32(),
    charisma: t.i32(),
    bornTick: t.u64(),
    generation: t.u32(),
    parentAId: t.u64().optional(),
    parentBId: t.u64().optional(),
    controllerId: t.identity(),
    pendingAction: t.string().optional(),
    lastActionTick: t.u64(),
    kills: t.u32(),
    giftsGivenCount: t.u32(),
    offspringCount: t.u32(),
    territoryScore: t.u32(),
    continentId: t.u64(),
  }
);

/** Historical record. Mirrors agent structure plus death metadata. */
const deadAgent = table(
  {
    name: 'dead_agent',
    public: true,
    indexes: [
      { name: 'dead_agent_controller_id', algorithm: 'btree' as const, columns: ['controllerId'] },
    ],
  },
  {
    id: t.u64().primaryKey(),
    name: t.string(),
    x: t.i32(),
    y: t.i32(),
    strength: t.i32(),
    speed: t.i32(),
    vision: t.i32(),
    charisma: t.i32(),
    bornTick: t.u64(),
    deathTick: t.u64(),
    causeOfDeath: t.string(),
    ticksSurvived: t.u64(),
    generation: t.u32(),
    parentAId: t.u64().optional(),
    parentBId: t.u64().optional(),
    controllerId: t.identity(),
    kills: t.u32(),
    giftsGivenCount: t.u32(),
    offspringCount: t.u32(),
    finalEnergy: t.i32(),
  }
);

/** World grid. Every habitable tile. Water = absence of a row. */
const tile = table(
  {
    name: 'tile',
    public: true,
    indexes: [
      { name: 'tile_chunk_x', algorithm: 'btree' as const, columns: ['chunkX'] },
    ],
  },
  {
    id: t.u64().primaryKey().autoInc(),
    x: t.i32(),
    y: t.i32(),
    chunkX: t.i32(),
    chunkY: t.i32(),
    tileType: t.string(),
    foodAvailable: t.bool(),
    foodRespawnTick: t.u64(),
    carrionEnergy: t.i32(),
    continentId: t.u64(),
    createdTick: t.u64(),
  }
);

/** Landmass metadata. */
const continent = table(
  { name: 'continent', public: true },
  {
    id: t.u64().primaryKey().autoInc(),
    name: t.string(),
    createdTick: t.u64(),
    tileCount: t.u32(),
    agentCount: t.u32(),
    originX: t.i32(),
    originY: t.i32(),
  }
);

/** Transient signal messages. Event table — auto-deleted after tx. */
const signal = table(
  {
    name: 'signal',
    public: true,
    event: true,
  },
  {
    id: t.u64().primaryKey().autoInc(),
    senderId: t.u64(),
    senderCharisma: t.i32(),
    message: t.string(),
    x: t.i32(),
    y: t.i32(),
    radius: t.i32(),
    tick: t.u64(),
  }
);

/** Notable events. Persistent log for spectator display. */
const worldEvent = table(
  {
    name: 'world_event',
    public: true,
    indexes: [
      { name: 'world_event_tick', algorithm: 'btree' as const, columns: ['tick'] },
    ],
  },
  {
    id: t.u64().primaryKey().autoInc(),
    tick: t.u64(),
    eventType: t.string(),
    message: t.string(),
    x: t.i32().optional(),
    y: t.i32().optional(),
    primaryAgentId: t.u64().optional(),
    secondaryAgentId: t.u64().optional(),
  }
);

/** Gift relationships for network size leaderboard. */
const giftLog = table(
  {
    name: 'gift_log',
    public: true,
    indexes: [
      { name: 'gift_log_giver_id', algorithm: 'btree' as const, columns: ['giverId'] },
    ],
  },
  {
    id: t.u64().primaryKey().autoInc(),
    giverId: t.u64(),
    receiverId: t.u64(),
    firstGiftTick: t.u64(),
    totalGifted: t.u32(),
  }
);

// ============================================================
// Event Tables (transient — auto-deleted after transaction)
// ============================================================

/** Attack/damage notifications for spectator combat feed. */
const combatEvent = table(
  { name: 'combat_event', public: true, event: true },
  {
    id: t.u64().primaryKey().autoInc(),
    tick: t.u64(),
    attackerId: t.u64(),
    attackerName: t.string(),
    defenderId: t.u64(),
    defenderName: t.string(),
    damage: t.i32(),
    attackerStrength: t.i32(),
    defenderStrength: t.i32(),
    x: t.i32(),
    y: t.i32(),
  }
);

/** Agent death notifications for spectator death feed. */
const deathEvent = table(
  { name: 'death_event', public: true, event: true },
  {
    id: t.u64().primaryKey().autoInc(),
    tick: t.u64(),
    agentId: t.u64(),
    agentName: t.string(),
    causeOfDeath: t.string(),
    x: t.i32(),
    y: t.i32(),
    ticksSurvived: t.u64(),
    carrionDropped: t.i32(),
  }
);

/** Offspring spawned notifications for spectator birth feed. */
const birthEvent = table(
  { name: 'birth_event', public: true, event: true },
  {
    id: t.u64().primaryKey().autoInc(),
    tick: t.u64(),
    offspringId: t.u64(),
    offspringName: t.string(),
    parentAId: t.u64(),
    parentAName: t.string(),
    parentBId: t.u64(),
    parentBName: t.string(),
    generation: t.u32(),
    x: t.i32(),
    y: t.i32(),
  }
);

/** World expansion/contraction notifications. */
const worldChangeEvent = table(
  { name: 'world_change_event', public: true, event: true },
  {
    id: t.u64().primaryKey().autoInc(),
    tick: t.u64(),
    changeType: t.string(), // 'grow' | 'emerge' | 'contract'
    tilesAffected: t.u32(),
    message: t.string(),
  }
);

/** Day/night and season transition notifications. */
const cycleEvent = table(
  { name: 'cycle_event', public: true, event: true },
  {
    id: t.u64().primaryKey().autoInc(),
    tick: t.u64(),
    cycleType: t.string(), // 'day_night' | 'season'
    newValue: t.string(),
    message: t.string(),
  }
);

/** Scheduled tick trigger. Drives 5-second game tick. */
const tickSchedule = table(
  {
    name: 'tick_schedule',
    public: true,
    scheduled: (): any => tick_update,
  },
  {
    scheduledId: t.u64().primaryKey().autoInc(),
    scheduledAt: t.scheduleAt(),
  }
);

// ============================================================
// Schema
// ============================================================

const spacetimedb = schema({
  // Regular tables
  worldState,
  agent,
  deadAgent,
  tile,
  continent,
  worldEvent,
  giftLog,
  tickSchedule,
  // Event tables (transient — auto-deleted after transaction commit)
  signal,
  combatEvent,
  deathEvent,
  birthEvent,
  worldChangeEvent,
  cycleEvent,
});

export default spacetimedb;

// ============================================================
// Views
// NOTE: Due to maincloud's 1-index-per-table limitation, we cannot
// add a controllerId index to the agent table. The my_agents view
// is skipped — clients filter by identity client-side.
// Leaderboards use query builder views which can scan tables.
// ============================================================

/** Global stats view — surfaces the world_state singleton for all subscribers. */
export const global_stats = spacetimedb.anonymousView(
  { name: 'global_stats', public: true },
  t.array(worldState.rowType),
  (ctx) => {
    const ws = ctx.db.worldState.id.find(0n);
    return ws ? [ws] : [];
  }
);

// ============================================================
// Domain imports
// ============================================================

import { createRng, nextInt } from './domain/rng';
import { toChunk } from './domain/spatial';
import { generateOriginIsland } from './domain/world-generation';
import { generateIslandName } from './domain/world-names';
import { selectSpawnRegion, selectSpawnTile } from './domain/spawn-balancing';
import { parseAction, groupActionsByType } from './domain/tick';
import { resolveMove } from './domain/movement';
import { calculateDamage, applyDamage, canAttack } from './domain/combat';
import {
  applyPassiveDecay,
  applyAttackCost,
  applySignalCost,
  applyBreedCost,
  addEnergy,
  hasEnoughEnergy,
  getMovementCost,
} from './domain/energy';
import { canForage, calculateForageYield, resolveForageContention } from './domain/forage';
import { resolveRest } from './domain/rest';
import { validateSignal } from './domain/signal';
import { validateGift, resolveGift } from './domain/gift';
import { isDead, calculateCarrion, determineCauseOfDeath } from './domain/death';
import { canBreed, inheritGenes, calculateOffspringStats } from './domain/breeding';
import { getDayNight } from './domain/day-night';
import { getSeason, calculateFoodRespawnDelay } from './domain/seasons';
import {
  calculateDensity,
  shouldExpand,
  shouldContract,
  selectExpansionType,
  growContinent as growContinentDomain,
  emergeIsland as emergeIslandDomain,
  selectTilesForContraction,
} from './domain/world-generation';
import type { TileData, TileType, Direction } from './domain/types';
import type { Rng } from './domain/rng';

// ============================================================
// Lifecycle Hooks
// ============================================================

const TICK_INTERVAL_MICROS = 5_000_000n; // 5 seconds

export const init = spacetimedb.init((ctx) => {
  // Seed PRNG from timestamp
  const seed = Number(ctx.timestamp.microsSinceUnixEpoch % BigInt(2 ** 32));
  let rng = createRng(seed);

  // Create world_state singleton
  ctx.db.worldState.insert({
    id: 0n,
    currentTick: 0n,
    dayNight: 'day',
    season: 'spring',
    totalAgentsAlive: 0,
    totalAgentsEver: 0n,
    worldCreatedTick: 0n,
    rngSeed: BigInt(seed),
  });

  // Generate origin island name
  const [islandName, rng1] = generateIslandName(rng);
  rng = rng1;

  // Create first continent
  const continentRow = ctx.db.continent.insert({
    id: 0n,
    name: islandName,
    createdTick: 0n,
    tileCount: 0,
    agentCount: 0,
    originX: 0,
    originY: 0,
  });

  // Generate origin island tiles
  const [tiles, rng2] = generateOriginIsland(rng);
  rng = rng2;

  let tileCount = 0;
  for (const td of tiles) {
    const chunk = toChunk(td.x, td.y);
    ctx.db.tile.insert({
      id: 0n,
      x: td.x,
      y: td.y,
      chunkX: chunk.chunkX,
      chunkY: chunk.chunkY,
      tileType: td.tileType,
      foodAvailable: td.foodAvailable,
      foodRespawnTick: 0n,
      carrionEnergy: 0,
      continentId: continentRow.id,
      createdTick: 0n,
    });
    tileCount++;
  }

  // Update continent tile count
  ctx.db.continent.id.update({ ...continentRow, tileCount });

  // Save updated rng seed
  const [seedVal, _rng3] = nextInt(rng, 0, 2147483647);
  const ws = ctx.db.worldState.id.find(0n)!;
  ctx.db.worldState.id.update({ ...ws, rngSeed: BigInt(seedVal) });

  // Schedule first tick
  ctx.db.tickSchedule.insert({
    scheduledId: 0n,
    scheduledAt: ScheduleAt.time(
      ctx.timestamp.microsSinceUnixEpoch + TICK_INTERVAL_MICROS
    ),
  });
});

export const onConnect = spacetimedb.clientConnected((ctx) => {
  console.info(`Client connected: ${ctx.sender.toHexString()}`);
});

export const onDisconnect = spacetimedb.clientDisconnected((ctx) => {
  console.info(`Client disconnected: ${ctx.sender.toHexString()}`);
});

// ============================================================
// Register Agent Reducer
// ============================================================

export const register_agent = spacetimedb.reducer(
  { name: t.string() },
  (ctx, { name }) => {
    const ws = ctx.db.worldState.id.find(0n);
    if (!ws) throw new SenderError('World not initialized');

    let rng = createRng(Number(ws.rngSeed));

    // Collect continents for spawn balancing
    const continents: Array<{ id: number; agentCount: number; tileCount: number }> = [];
    for (const c of ctx.db.continent.iter()) {
      continents.push({
        id: Number(c.id),
        agentCount: c.agentCount,
        tileCount: c.tileCount,
      });
    }

    const regionId = selectSpawnRegion(continents);
    if (regionId < 0) throw new SenderError('No valid spawn region');

    // Get tiles for the chosen continent
    const regionTiles: TileData[] = [];
    for (const tileRow of ctx.db.tile.iter()) {
      if (Number(tileRow.continentId) === regionId) {
        regionTiles.push({
          x: tileRow.x,
          y: tileRow.y,
          tileType: tileRow.tileType as TileType,
          foodAvailable: tileRow.foodAvailable,
          carrionEnergy: tileRow.carrionEnergy,
        });
      }
    }

    // Get agent positions on this continent for overcrowding check
    const agentPositions: Array<{ x: number; y: number }> = [];
    for (const a of ctx.db.agent.iter()) {
      if (Number(a.continentId) === regionId) {
        agentPositions.push({ x: a.x, y: a.y });
      }
    }

    const [spawnPos, rng1] = selectSpawnTile(regionTiles, agentPositions, rng);
    rng = rng1;

    if (!spawnPos) throw new SenderError('No valid spawn tile found');

    // Randomize genes
    const [strength, rng2] = nextInt(rng, 1, 10);
    const [speed, rng3] = nextInt(rng2, 1, 3);
    const [vision, rng4] = nextInt(rng3, 1, 5);
    const [charisma, rng5] = nextInt(rng4, 1, 10);
    rng = rng5;

    const chunk = toChunk(spawnPos.x, spawnPos.y);

    // Insert agent
    ctx.db.agent.insert({
      id: 0n,
      name,
      x: spawnPos.x,
      y: spawnPos.y,
      chunkX: chunk.chunkX,
      chunkY: chunk.chunkY,
      energy: 50,
      health: 50,
      strength,
      speed,
      vision,
      charisma,
      bornTick: ws.currentTick,
      generation: 0,
      parentAId: undefined,
      parentBId: undefined,
      controllerId: ctx.sender,
      pendingAction: undefined,
      lastActionTick: 0n,
      kills: 0,
      giftsGivenCount: 0,
      offspringCount: 0,
      territoryScore: 0,
      continentId: BigInt(regionId),
    });

    // Update continent agent count
    const cont = ctx.db.continent.id.find(BigInt(regionId));
    if (cont) {
      ctx.db.continent.id.update({ ...cont, agentCount: cont.agentCount + 1 });
    }

    // Update world state
    const [seedVal, _rng6] = nextInt(rng, 0, 2147483647);
    ctx.db.worldState.id.update({
      ...ws,
      totalAgentsAlive: ws.totalAgentsAlive + 1,
      totalAgentsEver: ws.totalAgentsEver + 1n,
      rngSeed: BigInt(seedVal),
    });
  }
);

// ============================================================
// Submit Action Reducer
// ============================================================

export const submit_action = spacetimedb.reducer(
  { agentId: t.u64(), actionJson: t.string() },
  (ctx, { agentId, actionJson }) => {
    const a = ctx.db.agent.id.find(agentId);
    if (!a) throw new SenderError('Agent not found');

    if (a.controllerId.toHexString() !== ctx.sender.toHexString()) {
      throw new SenderError('Not authorized to control this agent');
    }

    const parsed = parseAction(actionJson);
    if (!parsed) throw new SenderError('Invalid action format');

    ctx.db.agent.id.update({
      ...a,
      pendingAction: actionJson,
      lastActionTick: ctx.db.worldState.id.find(0n)?.currentTick ?? 0n,
    });
  }
);

// ============================================================
// Tick Update Reducer (scheduled)
// ============================================================

export const tick_update = spacetimedb.reducer(
  { arg: tickSchedule.rowType },
  (ctx, { arg: _arg }) => {
    const ws = ctx.db.worldState.id.find(0n);
    if (!ws) return;

    let rng: Rng = createRng(Number(ws.rngSeed));
    const currentTick = ws.currentTick;
    const nextTick = currentTick + 1n;

    // ─── Collect agents and parse actions ───
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    type AgentRow = any;

    const allAgents: AgentRow[] = [];
    const agentsWithActions: Array<{ agent: AgentRow; action: ReturnType<typeof parseAction> }> = [];

    for (const a of ctx.db.agent.iter()) {
      allAgents.push(a);
      if (a.pendingAction) {
        const action = parseAction(a.pendingAction);
        if (action) {
          agentsWithActions.push({ agent: a, action });
        }
      }
    }

    // Group actions by type
    const actionGroups = groupActionsByType(
      agentsWithActions.map((entry) => ({
        agentId: Number(entry.agent.id),
        action: entry.action!,
      }))
    );

    // Build agent lookup map
    const agentById = new Map<string, AgentRow>();
    for (const a of allAgents) {
      agentById.set(a.id.toString(), a);
    }

    // Collect all tiles for spatial queries
    const allTiles: Array<any> = [];
    for (const tileRow of ctx.db.tile.iter()) {
      allTiles.push(tileRow);
    }

    // Track damage dealt this tick (for simultaneous combat)
    const damageDealt = new Map<string, number>();
    // Track last attacker for cause of death
    const lastAttacker = new Map<string, bigint>();

    // ─── 1. Resolve Move actions ───
    const moveActions = actionGroups['move'] || [];
    for (const entry of moveActions) {
      const a = agentById.get(entry.agentId.toString());
      if (!a) continue;

      const tileDatas: TileData[] = allTiles.map((tRow: any) => ({
        x: tRow.x as number,
        y: tRow.y as number,
        tileType: tRow.tileType as TileType,
        foodAvailable: tRow.foodAvailable as boolean,
        carrionEnergy: tRow.carrionEnergy as number,
      }));

      const direction = (entry.action as { action: string; direction: string }).direction as Direction;
      const newPos = resolveMove(
        { x: a.x, y: a.y },
        direction,
        a.speed,
        tileDatas
      );

      if (newPos.x !== a.x || newPos.y !== a.y) {
        const chunk = toChunk(newPos.x, newPos.y);
        // Find tile type at new position for movement cost
        const destTile = allTiles.find((tRow: any) => tRow.x === newPos.x && tRow.y === newPos.y);
        const moveCost = destTile ? getMovementCost(destTile.tileType as TileType) : 1;

        const updated = { ...a, x: newPos.x, y: newPos.y, chunkX: chunk.chunkX, chunkY: chunk.chunkY, energy: a.energy - moveCost };
        ctx.db.agent.id.update(updated);
        agentById.set(a.id.toString(), updated);
      }
    }

    // ─── 2. Resolve Attack actions ───
    const attackActions = actionGroups['attack'] || [];
    for (const entry of attackActions) {
      const a = agentById.get(entry.agentId.toString());
      if (!a) continue;

      const targetId = (entry.action as { action: string; targetId: bigint }).targetId;
      const target = agentById.get(targetId.toString());
      if (!target) continue;

      if (!canAttack({ x: a.x, y: a.y }, { x: target.x, y: target.y })) continue;
      if (!hasEnoughEnergy(a.energy, 3)) continue;

      const damage = calculateDamage(a.strength);

      // Accumulate damage (simultaneous)
      const prevDamage = damageDealt.get(targetId.toString()) || 0;
      damageDealt.set(targetId.toString(), prevDamage + damage);
      lastAttacker.set(targetId.toString(), a.id);

      // Deduct attack energy cost
      const updatedAttacker = { ...a, energy: applyAttackCost(a.energy) };
      ctx.db.agent.id.update(updatedAttacker);
      agentById.set(a.id.toString(), updatedAttacker);

      // Insert combat event
      ctx.db.combatEvent.insert({
        id: 0n,
        tick: currentTick,
        attackerId: a.id,
        attackerName: a.name,
        defenderId: target.id,
        defenderName: target.name,
        damage,
        attackerStrength: a.strength,
        defenderStrength: target.strength,
        x: target.x,
        y: target.y,
      });
    }

    // Apply accumulated combat damage simultaneously
    for (const [targetIdStr, totalDamage] of damageDealt) {
      const target = agentById.get(targetIdStr);
      if (!target) continue;

      const newHealth = applyDamage(target.health, totalDamage);
      const updated = { ...target, health: newHealth };
      ctx.db.agent.id.update(updated);
      agentById.set(targetIdStr, updated);
    }

    // ─── 3. Resolve Forage actions ───
    const forageActions = actionGroups['forage'] || [];
    // Group foragers by tile position
    const foragersByTile = new Map<string, Array<{ agentId: string; agent: AgentRow }>>();
    for (const entry of forageActions) {
      const a = agentById.get(entry.agentId.toString());
      if (!a) continue;
      const key = `${a.x},${a.y}`;
      const group = foragersByTile.get(key) || [];
      group.push({ agentId: entry.agentId.toString(), agent: a });
      foragersByTile.set(key, group);
    }

    for (const [posKey, foragers] of foragersByTile) {
      const [px, py] = posKey.split(',').map(Number);
      const tileRow = allTiles.find((tRow: any) => tRow.x === px && tRow.y === py);
      if (!tileRow) continue;

      const td: TileData = {
        x: tileRow.x,
        y: tileRow.y,
        tileType: tileRow.tileType as TileType,
        foodAvailable: tileRow.foodAvailable as boolean,
        carrionEnergy: tileRow.carrionEnergy as number,
      };

      if (!canForage(td)) continue;

      const [totalYield, rng1] = calculateForageYield(rng, td);
      rng = rng1;

      const [shares, rng2] = resolveForageContention(foragers.length, totalYield, rng);
      rng = rng2;

      for (let i = 0; i < foragers.length; i++) {
        const f = agentById.get(foragers[i].agentId);
        if (!f) continue;
        const updated = { ...f, energy: addEnergy(f.energy, shares[i]) };
        ctx.db.agent.id.update(updated);
        agentById.set(foragers[i].agentId, updated);
      }

      // Deplete food/carrion on tile
      if (td.carrionEnergy > 0) {
        ctx.db.tile.id.update({ ...tileRow, carrionEnergy: 0 });
      } else if (td.foodAvailable) {
        const season = getSeason(Number(currentTick));
        const respawnDelay = calculateFoodRespawnDelay(30, season);
        ctx.db.tile.id.update({
          ...tileRow,
          foodAvailable: false,
          foodRespawnTick: nextTick + BigInt(respawnDelay),
        });
      }
    }

    // ─── 4. Resolve Rest actions ───
    const restActions = actionGroups['rest'] || [];
    for (const entry of restActions) {
      const a = agentById.get(entry.agentId.toString());
      if (!a) continue;

      const tileRow = allTiles.find((tRow: any) => tRow.x === a.x && tRow.y === a.y);
      const tileType = tileRow ? (tileRow.tileType as TileType) : 'plains';

      const { newEnergy, newHealth } = resolveRest(a.energy, a.health, tileType);
      const updated = { ...a, energy: newEnergy, health: newHealth };
      ctx.db.agent.id.update(updated);
      agentById.set(entry.agentId.toString(), updated);
    }

    // ─── 5. Resolve Signal actions ───
    const signalActions = actionGroups['signal'] || [];
    for (const entry of signalActions) {
      const a = agentById.get(entry.agentId.toString());
      if (!a) continue;

      const sig = entry.action as { action: string; message: string; radius: number };
      const validation = validateSignal(sig.message, sig.radius, a.vision);
      if (!validation.valid) continue;
      if (!hasEnoughEnergy(a.energy, 2)) continue;

      // Deduct signal cost
      const updated = { ...a, energy: applySignalCost(a.energy) };
      ctx.db.agent.id.update(updated);
      agentById.set(entry.agentId.toString(), updated);

      // Insert signal event
      ctx.db.signal.insert({
        id: 0n,
        senderId: a.id,
        senderCharisma: a.charisma,
        message: sig.message,
        x: a.x,
        y: a.y,
        radius: sig.radius,
        tick: currentTick,
      });
    }

    // ─── 6. Resolve Gift actions ───
    const giftActions = actionGroups['gift'] || [];
    for (const entry of giftActions) {
      const a = agentById.get(entry.agentId.toString());
      if (!a) continue;

      const giftData = entry.action as { action: string; targetId: bigint; amount: number };
      const target = agentById.get(giftData.targetId.toString());
      if (!target) continue;

      const validation = validateGift(giftData.amount, a.energy);
      if (!validation.valid) continue;

      const { newSenderEnergy, newRecipientEnergy } = resolveGift(
        a.energy,
        target.energy,
        giftData.amount
      );

      const updatedSender = { ...a, energy: newSenderEnergy, giftsGivenCount: a.giftsGivenCount + 1 };
      ctx.db.agent.id.update(updatedSender);
      agentById.set(entry.agentId.toString(), updatedSender);

      const updatedTarget = { ...target, energy: newRecipientEnergy };
      ctx.db.agent.id.update(updatedTarget);
      agentById.set(giftData.targetId.toString(), updatedTarget);

      // Update or create gift log
      let existingLog = null;
      for (const log of ctx.db.giftLog.iter()) {
        if (log.giverId === a.id && log.receiverId === giftData.targetId) {
          existingLog = log;
          break;
        }
      }

      if (existingLog) {
        ctx.db.giftLog.id.update({
          ...existingLog,
          totalGifted: existingLog.totalGifted + giftData.amount,
        });
      } else {
        ctx.db.giftLog.insert({
          id: 0n,
          giverId: a.id,
          receiverId: giftData.targetId,
          firstGiftTick: currentTick,
          totalGifted: giftData.amount,
        });
      }
    }

    // ─── 7. Resolve Breed actions ───
    const breedActions = actionGroups['breed'] || [];
    const breedPairs = new Set<string>();

    for (const entry of breedActions) {
      const a = agentById.get(entry.agentId.toString());
      if (!a) continue;

      const breedData = entry.action as { action: string; partnerId: bigint };
      const partner = agentById.get(breedData.partnerId.toString());
      if (!partner) continue;

      // Check mutual targeting
      const pairKey = [a.id.toString(), partner.id.toString()].sort().join('-');
      if (breedPairs.has(pairKey)) continue;

      // Check if partner is also trying to breed with this agent
      const partnerBreedAction = breedActions.find(
        (e) => e.agentId === Number(partner.id) &&
          (e.action as { partnerId: bigint }).partnerId === a.id
      );

      const mutual = !!partnerBreedAction;

      if (!canBreed(
        { energy: a.energy, position: { x: a.x, y: a.y } },
        { energy: partner.energy, position: { x: partner.x, y: partner.y } },
        mutual
      )) continue;

      breedPairs.add(pairKey);

      // Inherit genes
      const [genes, rng1] = inheritGenes(
        { strength: a.strength, speed: a.speed, vision: a.vision, charisma: a.charisma },
        { strength: partner.strength, speed: partner.speed, vision: partner.vision, charisma: partner.charisma },
        rng
      );
      rng = rng1;

      const stats = calculateOffspringStats(a.generation, partner.generation);
      const chunk = toChunk(a.x, a.y);

      // Deduct breed cost from both parents
      const updatedA = { ...a, energy: applyBreedCost(a.energy), offspringCount: a.offspringCount + 1 };
      ctx.db.agent.id.update(updatedA);
      agentById.set(a.id.toString(), updatedA);

      const updatedPartner = { ...partner, energy: applyBreedCost(partner.energy), offspringCount: partner.offspringCount + 1 };
      ctx.db.agent.id.update(updatedPartner);
      agentById.set(partner.id.toString(), updatedPartner);

      // Create offspring name from parent names
      const [nameIdx, rng2] = nextInt(rng, 0, 999);
      rng = rng2;
      const parentBaseName = a.name.split('-')[0] || a.name;
      const offspringName = `${parentBaseName}-G${stats.generation}-${nameIdx}`;

      // Insert offspring
      const offspring = ctx.db.agent.insert({
        id: 0n,
        name: offspringName,
        x: a.x,
        y: a.y,
        chunkX: chunk.chunkX,
        chunkY: chunk.chunkY,
        energy: stats.energy,
        health: stats.health,
        strength: genes.strength,
        speed: genes.speed,
        vision: genes.vision,
        charisma: genes.charisma,
        bornTick: nextTick,
        generation: stats.generation,
        parentAId: a.id,
        parentBId: partner.id,
        controllerId: a.controllerId,
        pendingAction: undefined,
        lastActionTick: 0n,
        kills: 0,
        giftsGivenCount: 0,
        offspringCount: 0,
        territoryScore: 0,
        continentId: a.continentId,
      });

      agentById.set(offspring.id.toString(), offspring);

      // Insert birth event
      ctx.db.birthEvent.insert({
        id: 0n,
        tick: currentTick,
        offspringId: offspring.id,
        offspringName: offspringName,
        parentAId: a.id,
        parentAName: a.name,
        parentBId: partner.id,
        parentBName: partner.name,
        generation: stats.generation,
        x: a.x,
        y: a.y,
      });
    }

    // ─── 8. Apply passive energy decay ───
    for (const [id, a] of agentById) {
      const decayed = applyPassiveDecay(a.energy);
      let newEnergy = decayed;

      // Additional shallow water cost
      const tileRow = allTiles.find((tRow: any) => tRow.x === a.x && tRow.y === a.y);
      if (tileRow && tileRow.tileType === 'shallow_water') {
        newEnergy -= 1;
      }

      if (newEnergy !== a.energy) {
        const updated = { ...a, energy: newEnergy };
        ctx.db.agent.id.update(updated);
        agentById.set(id, updated);
      }
    }

    // ─── 9. Advance food respawn timers ───
    for (const tileRow of allTiles) {
      if (!tileRow.foodAvailable && tileRow.tileType === 'forest' && tileRow.foodRespawnTick > 0n) {
        if (nextTick >= tileRow.foodRespawnTick) {
          ctx.db.tile.id.update({ ...tileRow, foodAvailable: true, foodRespawnTick: 0n });
        }
      }
    }

    // ─── 10. Death check ───
    let deathCount = 0;
    const agentsToRemove: string[] = [];

    for (const [id, a] of agentById) {
      if (isDead(a.energy, a.health)) {
        const carrion = calculateCarrion(Math.max(0, a.energy));
        const attacker = lastAttacker.get(id);
        const cause = determineCauseOfDeath(
          a.energy,
          a.health,
          attacker ? Number(attacker) : undefined
        );

        // Place carrion on tile
        if (carrion > 0) {
          const tileRow = allTiles.find((tRow: any) => tRow.x === a.x && tRow.y === a.y);
          if (tileRow) {
            ctx.db.tile.id.update({
              ...tileRow,
              carrionEnergy: tileRow.carrionEnergy + carrion,
            });
          }
        }

        // Credit kills to attacker
        if (attacker) {
          const attackerAgent = agentById.get(attacker.toString());
          if (attackerAgent) {
            const updated = { ...attackerAgent, kills: attackerAgent.kills + 1 };
            ctx.db.agent.id.update(updated);
            agentById.set(attacker.toString(), updated);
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
          deathTick: nextTick,
          causeOfDeath: cause,
          ticksSurvived: nextTick - a.bornTick,
          generation: a.generation,
          parentAId: a.parentAId,
          parentBId: a.parentBId,
          controllerId: a.controllerId,
          kills: a.kills,
          giftsGivenCount: a.giftsGivenCount,
          offspringCount: a.offspringCount,
          finalEnergy: a.energy,
        });

        // Insert death event
        ctx.db.deathEvent.insert({
          id: 0n,
          tick: currentTick,
          agentId: a.id,
          agentName: a.name,
          causeOfDeath: cause,
          x: a.x,
          y: a.y,
          ticksSurvived: nextTick - a.bornTick,
          carrionDropped: carrion,
        });

        // Delete from agent table
        ctx.db.agent.id.delete(a.id);
        agentsToRemove.push(id);
        deathCount++;

        // Update continent agent count
        const cont = ctx.db.continent.id.find(a.continentId);
        if (cont && cont.agentCount > 0) {
          ctx.db.continent.id.update({ ...cont, agentCount: cont.agentCount - 1 });
        }
      }
    }

    // Remove dead agents from lookup
    for (const id of agentsToRemove) {
      agentById.delete(id);
    }

    // ─── 11. Day/Night cycle ───
    const prevDayNight = ws.dayNight;
    const newDayNight = getDayNight(Number(nextTick));
    if (newDayNight !== prevDayNight) {
      ctx.db.cycleEvent.insert({
        id: 0n,
        tick: nextTick,
        cycleType: 'day_night',
        newValue: newDayNight,
        message: newDayNight === 'night' ? 'Night has fallen.' : 'Dawn breaks.',
      });
    }

    // ─── 12. Season cycle ───
    const prevSeason = ws.season;
    const newSeason = getSeason(Number(nextTick));
    if (newSeason !== prevSeason) {
      const seasonMessages: Record<string, string> = {
        spring: 'Spring has arrived. Food regrowth returns to normal.',
        summer: 'Summer is here. Food regrowth is doubled.',
        autumn: 'Autumn has come. Food regrowth returns to normal.',
        winter: 'Winter has begun. Food regrowth halved.',
      };
      ctx.db.cycleEvent.insert({
        id: 0n,
        tick: nextTick,
        cycleType: 'season',
        newValue: newSeason,
        message: seasonMessages[newSeason] || `Season changed to ${newSeason}.`,
      });
    }

    // ─── 13. World expansion/contraction (every 100 ticks) ───
    if (Number(nextTick) % 100 === 0) {
      const aliveCount = agentById.size;
      let habitableTiles = 0;
      for (const _tileRow of allTiles) {
        habitableTiles++;
      }

      const density = calculateDensity(aliveCount, habitableTiles);

      if (shouldExpand(density)) {
        const [expansionType, rng1] = selectExpansionType(rng);
        rng = rng1;

        if (expansionType === 'grow') {
          // Find continent with highest density
          let bestCont = null;
          let bestDensity = -1;
          for (const c of ctx.db.continent.iter()) {
            if (c.tileCount === 0) continue;
            const d = c.agentCount / c.tileCount;
            if (d > bestDensity) {
              bestDensity = d;
              bestCont = c;
            }
          }

          if (bestCont) {
            const contTiles: TileData[] = [];
            for (const tileRow of allTiles) {
              if (tileRow.continentId === bestCont.id) {
                contTiles.push({
                  x: tileRow.x, y: tileRow.y,
                  tileType: tileRow.tileType as TileType,
                  foodAvailable: tileRow.foodAvailable,
                  carrionEnergy: tileRow.carrionEnergy,
                });
              }
            }

            const [newTiles, rng2] = growContinentDomain(contTiles, rng);
            rng = rng2;

            for (const td of newTiles) {
              const chunk = toChunk(td.x, td.y);
              ctx.db.tile.insert({
                id: 0n, x: td.x, y: td.y,
                chunkX: chunk.chunkX, chunkY: chunk.chunkY,
                tileType: td.tileType, foodAvailable: td.foodAvailable,
                foodRespawnTick: 0n, carrionEnergy: 0,
                continentId: bestCont.id, createdTick: nextTick,
              });
            }

            ctx.db.continent.id.update({
              ...bestCont,
              tileCount: bestCont.tileCount + newTiles.length,
            });

            if (newTiles.length > 0) {
              ctx.db.worldChangeEvent.insert({
                id: 0n, tick: nextTick,
                changeType: 'grow', tilesAffected: newTiles.length,
                message: `${bestCont.name} has grown by ${newTiles.length} tiles.`,
              });
            }
          }
        } else {
          // Emerge new island
          const existingTileData: TileData[] = allTiles.map((tRow: any) => ({
            x: tRow.x, y: tRow.y,
            tileType: tRow.tileType as TileType,
            foodAvailable: tRow.foodAvailable,
            carrionEnergy: tRow.carrionEnergy,
          }));

          const [newTiles, rng2] = emergeIslandDomain(existingTileData, rng);
          rng = rng2;

          if (newTiles.length > 0) {
            const [islandName, rng3] = generateIslandName(rng);
            rng = rng3;

            const newContinent = ctx.db.continent.insert({
              id: 0n, name: islandName, createdTick: nextTick,
              tileCount: newTiles.length, agentCount: 0,
              originX: newTiles[0].x, originY: newTiles[0].y,
            });

            for (const td of newTiles) {
              const chunk = toChunk(td.x, td.y);
              ctx.db.tile.insert({
                id: 0n, x: td.x, y: td.y,
                chunkX: chunk.chunkX, chunkY: chunk.chunkY,
                tileType: td.tileType, foodAvailable: td.foodAvailable,
                foodRespawnTick: 0n, carrionEnergy: 0,
                continentId: newContinent.id, createdTick: nextTick,
              });
            }

            ctx.db.worldChangeEvent.insert({
              id: 0n, tick: nextTick,
              changeType: 'emerge', tilesAffected: newTiles.length,
              message: `A new island has emerged: ${islandName}!`,
            });
          }
        }
      } else if (shouldContract(density)) {
        // Contract: remove newest coastal tiles
        const tilesWithAge = allTiles.map((tRow: any) => ({
          x: tRow.x as number,
          y: tRow.y as number,
          tileType: tRow.tileType as TileType,
          foodAvailable: tRow.foodAvailable as boolean,
          carrionEnergy: tRow.carrionEnergy as number,
          createdTick: Number(tRow.createdTick),
          continentId: Number(tRow.continentId),
        }));

        const continentInfos = [];
        for (const c of ctx.db.continent.iter()) {
          continentInfos.push({
            id: Number(c.id),
            tileCount: c.tileCount,
            isOrigin: c.createdTick === 0n,
          });
        }

        const toRemove = selectTilesForContraction(tilesWithAge, continentInfos, 30);

        for (const removeTile of toRemove) {
          const tileRow = allTiles.find(
            (tRow: any) => tRow.x === removeTile.x && tRow.y === removeTile.y
          );
          if (tileRow) {
            ctx.db.tile.id.delete(tileRow.id);

            const cont = ctx.db.continent.id.find(BigInt(removeTile.continentId));
            if (cont && cont.tileCount > 0) {
              ctx.db.continent.id.update({ ...cont, tileCount: cont.tileCount - 1 });
            }
          }
        }

        if (toRemove.length > 0) {
          ctx.db.worldChangeEvent.insert({
            id: 0n, tick: nextTick,
            changeType: 'contract', tilesAffected: toRemove.length,
            message: `The world has contracted. ${toRemove.length} tiles lost to the sea.`,
          });
        }
      }
    }

    // ─── 14. Clear pending actions ───
    for (const [id, a] of agentById) {
      if (a.pendingAction) {
        const updated = { ...a, pendingAction: undefined };
        ctx.db.agent.id.update(updated);
        agentById.set(id, updated);
      }
    }

    // ─── 15. Finalize: update world state ───
    const [seedVal, _rngFinal] = nextInt(rng, 0, 2147483647);

    ctx.db.worldState.id.update({
      ...ws,
      currentTick: nextTick,
      dayNight: newDayNight,
      season: newSeason,
      totalAgentsAlive: ws.totalAgentsAlive - deathCount,
      rngSeed: BigInt(seedVal),
    });

    // ─── 16. Re-schedule next tick ───
    ctx.db.tickSchedule.insert({
      scheduledId: 0n,
      scheduledAt: ScheduleAt.time(
        ctx.timestamp.microsSinceUnixEpoch + TICK_INTERVAL_MICROS
      ),
    });
  }
);
