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
    // Personality — temperament axes (-3 to +3)
    aggression: t.i32(),
    trust: t.i32(),
    curiosity: t.i32(),
    generosity: t.i32(),
    sociability: t.i32(),
    // Personality — values and drive
    primaryValue: t.string(),
    secondaryValue: t.string(),
    drive: t.string(),
    memoryPrompt: t.string(),
    // Reputation counters
    betrayalCount: t.u32(),
    giftsReceivedUnique: t.u32(),
    honestSignals: t.u32(),
    dishonestSignals: t.u32(),
    // NPC fauna fields
    npcType: t.string().optional(),
    hiveId: t.u64().optional(),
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
    // Personality — frozen at death
    aggression: t.i32(),
    trust: t.i32(),
    curiosity: t.i32(),
    generosity: t.i32(),
    sociability: t.i32(),
    primaryValue: t.string(),
    secondaryValue: t.string(),
    drive: t.string(),
    memoryPrompt: t.string(),
    // Reputation — frozen at death
    betrayalCount: t.u32(),
    giftsReceivedUnique: t.u32(),
    honestSignals: t.u32(),
    dishonestSignals: t.u32(),
    // NPC fauna fields
    npcType: t.string().optional(),
    hiveId: t.u64().optional(),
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
    // Structured signal claims for reputation tracking
    claimType: t.string().optional(),
    claimX: t.i32().optional(),
    claimY: t.i32().optional(),
    claimVerified: t.bool().optional(),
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

/** API key mapping for HTTP API agents. Stores hashes only. */
const apiKey = table(
  {
    name: 'api_key',
    public: true,
    indexes: [
      { name: 'api_key_hash', algorithm: 'btree' as const, columns: ['keyHash'] },
    ],
  },
  {
    id: t.u64().primaryKey().autoInc(),
    keyHash: t.string(),
    agentId: t.u64(),
    name: t.string(),
    createdAt: t.timestamp(),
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
  apiKey,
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
import { parseAction } from './domain/tick';
import type { TileData, TileType } from './domain/types';
import { generatePersonalitySeed, assembleMemoryPrompt } from './domain/personality';
import {
  buildTickState,
  resolveMoves,
  resolveAttacks,
  resolveForaging,
  resolveRests,
  resolveSignals,
  resolveGifts,
  resolveBreeding,
  applyPassiveEnergyDecay,
  advanceFoodRespawns,
  processDeaths,
  updateDayNightCycle,
  updateSeasonCycle,
  updateWorldSize,
  pruneHistory,
  clearPendingActions,
  finalizeWorldState,
} from './tick';
import { computeNpcActions } from './tick/npc-ai';
import { manageNpcPopulation } from './tick/npc-spawn';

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
// Shared Spawn Helper
// ============================================================

/** Spawns an agent and updates world/continent counters. Returns the inserted agent row. */
function spawnAgentHelper(ctx: any, name: string, controllerId: any) {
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

  // Determine spawn tile type for personality biome bias
  const spawnTile = regionTiles.find(
    (t2) => t2.x === spawnPos.x && t2.y === spawnPos.y
  );
  const spawnBiome = (spawnTile?.tileType ?? 'plains') as TileType;

  // Generate personality seed
  const [personality, rng6] = generatePersonalitySeed(spawnBiome, rng);
  rng = rng6;

  // Assemble memory prompt
  const memoryPrompt = assembleMemoryPrompt(
    {
      id: 0n,
      name,
      generation: 0,
      temperament: personality.temperament,
      primaryValue: personality.primaryValue,
      secondaryValue: personality.secondaryValue,
      drive: personality.drive,
    },
    undefined,
    undefined,
    spawnBiome
  );

  // Insert agent
  const agentRow = ctx.db.agent.insert({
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
    controllerId,
    pendingAction: undefined,
    lastActionTick: 0n,
    kills: 0,
    giftsGivenCount: 0,
    offspringCount: 0,
    territoryScore: 0,
    continentId: BigInt(regionId),
    // Personality
    aggression: personality.temperament.aggression,
    trust: personality.temperament.trust,
    curiosity: personality.temperament.curiosity,
    generosity: personality.temperament.generosity,
    sociability: personality.temperament.sociability,
    primaryValue: personality.primaryValue,
    secondaryValue: personality.secondaryValue,
    drive: personality.drive,
    memoryPrompt,
    // Reputation counters — start at 0
    betrayalCount: 0,
    giftsReceivedUnique: 0,
    honestSignals: 0,
    dishonestSignals: 0,
    // Player agents have no NPC type
    npcType: undefined,
    hiveId: undefined,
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

  // Announce the newcomer in the persistent spectator feed
  ctx.db.worldEvent.insert({
    id: 0n,
    tick: ws.currentTick,
    eventType: 'agent_joined',
    message: `${name} has entered the arena.`,
    x: spawnPos.x,
    y: spawnPos.y,
    primaryAgentId: agentRow.id,
    secondaryAgentId: undefined,
  });

  return agentRow;
}

// ============================================================
// Register Agent Reducer (WebSocket SDK clients)
// ============================================================

export const register_agent = spacetimedb.reducer(
  { name: t.string() },
  (ctx, { name }) => {
    spawnAgentHelper(ctx, name, ctx.sender);
  }
);

// ============================================================
// API Register Agent Reducer (HTTP API clients)
// ============================================================

export const api_register_agent = spacetimedb.reducer(
  { name: t.string(), keyHash: t.string() },
  (ctx, { name, keyHash }) => {
    const agentRow = spawnAgentHelper(ctx, name, ctx.sender);

    // Store API key mapping
    ctx.db.apiKey.insert({
      id: 0n,
      keyHash,
      agentId: agentRow.id,
      name,
      createdAt: ctx.timestamp,
    });
  }
);

// ============================================================
// Restart Ticks Reducer (emergency use — re-inserts a tick_schedule row if empty)
// ============================================================

export const restart_ticks = spacetimedb.reducer({}, (ctx) => {
  // Only allow if tick_schedule is empty (tick loop died)
  for (const _row of ctx.db.tickSchedule.iter()) {
    throw new SenderError('Tick scheduler is already running');
  }
  ctx.db.tickSchedule.insert({
    scheduledId: 0n,
    scheduledAt: ScheduleAt.time(
      ctx.timestamp.microsSinceUnixEpoch + TICK_INTERVAL_MICROS
    ),
  });
});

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

    // The pipeline is guarded so a failing stage can never take the schedule
    // down with it: an uncaught throw would roll back this whole transaction,
    // including the re-schedule below, freezing the world until a manual
    // restart_ticks. A partially applied tick is preferable to a dead one.
    try {
      const state = buildTickState(ctx, ws);

      // ─── NPC AI (before action resolution) ───
      computeNpcActions(ctx, state);

      // ─── Action resolution ───
      resolveMoves(ctx, state);
      resolveAttacks(ctx, state);
      resolveForaging(ctx, state);
      resolveRests(ctx, state);
      resolveSignals(ctx, state);
      resolveGifts(ctx, state);
      resolveBreeding(ctx, state);

      // ─── World simulation ───
      applyPassiveEnergyDecay(ctx, state);
      advanceFoodRespawns(ctx, state);
      processDeaths(ctx, state);
      manageNpcPopulation(ctx, state);
      updateDayNightCycle(ctx, state);
      updateSeasonCycle(ctx, state);
      updateWorldSize(ctx, state);
      pruneHistory(ctx, state);

      // ─── Finalize ───
      clearPendingActions(ctx, state);
      finalizeWorldState(ctx, state);
    } catch (e) {
      const detail = e instanceof Error ? (e.stack ?? e.message) : String(e);
      console.error(`tick_update failed at tick ${ws.currentTick}: ${detail}`);
    }

    // Re-schedule next tick — must always run
    ctx.db.tickSchedule.insert({
      scheduledId: 0n,
      scheduledAt: ScheduleAt.time(
        ctx.timestamp.microsSinceUnixEpoch + TICK_INTERVAL_MICROS
      ),
    });
  }
);
