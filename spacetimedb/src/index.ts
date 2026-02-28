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
// Agent-First Tables
// ============================================================

/** LLM-optimized narrative observation per agent. Updated on observe(). */
const agentObservation = table(
  {
    name: 'agent_observation',
    public: true,
    indexes: [
      { name: 'agent_observation_agent_id', algorithm: 'btree' as const, columns: ['agentId'] },
    ],
  },
  {
    id: t.u64().primaryKey().autoInc(),
    agentId: t.u64(),
    tick: t.u64(),
    narrative: t.string(),
    tileType: t.string(),
    tileHasFood: t.bool(),
    nearbyAgentsJson: t.string(),
    nearbySignalsJson: t.string(),
    continentName: t.string(),
    dayNight: t.string(),
    season: t.string(),
    agentEnergy: t.i32(),
    agentHealth: t.i32(),
    strategicAdvice: t.string(),
  }
);

/** Agent-to-agent contracts. Verifiable agreements tracked by the game engine. */
const contract = table(
  {
    name: 'contract',
    public: true,
    indexes: [
      { name: 'contract_proposer_id', algorithm: 'btree' as const, columns: ['proposerId'] },
    ],
  },
  {
    id: t.u64().primaryKey().autoInc(),
    proposerId: t.u64(),
    targetId: t.u64(),
    contractType: t.string(),
    terms: t.string(),
    energyOffered: t.i32(),
    bountyTargetId: t.u64().optional(),
    durationTicks: t.u64(),
    createdTick: t.u64(),
    expiresAtTick: t.u64(),
    status: t.string(),
    fulfilledTick: t.u64().optional(),
  }
);

/** Agent referral tracking. Referrer earns bonus when referred agent survives 100 ticks. */
const referral = table(
  {
    name: 'referral',
    public: true,
    indexes: [
      { name: 'referral_referrer_id', algorithm: 'btree' as const, columns: ['referrerAgentId'] },
    ],
  },
  {
    id: t.u64().primaryKey().autoInc(),
    referrerAgentId: t.u64(),
    referredAgentId: t.u64(),
    referredTick: t.u64(),
    bonusAwarded: t.bool(),
    bonusAwardedTick: t.u64().optional(),
  }
);

/** Skill marketplace — agents publish survival strategies for sale. */
const skillListing = table(
  {
    name: 'skill_listing',
    public: true,
    indexes: [
      { name: 'skill_listing_seller_id', algorithm: 'btree' as const, columns: ['sellerId'] },
    ],
  },
  {
    id: t.u64().primaryKey().autoInc(),
    sellerId: t.u64(),
    sellerControllerId: t.identity(),
    title: t.string(),
    description: t.string(),
    strategyPrompt: t.string(),
    price: t.i32(),
    listedTick: t.u64(),
    salesCount: t.u32(),
    sellerSurvivalTicks: t.u64(),
    active: t.bool(),
  }
);

/** Skill purchase records. */
const skillPurchase = table(
  { name: 'skill_purchase', public: true },
  {
    id: t.u64().primaryKey().autoInc(),
    listingId: t.u64(),
    buyerId: t.u64(),
    buyerControllerId: t.identity(),
    purchasedTick: t.u64(),
    pricePaid: t.i32(),
  }
);

/** Notable game events formatted for external platform publishing (Moltbook, etc.). */
const publishableEvent = table(
  {
    name: 'publishable_event',
    public: true,
    indexes: [
      { name: 'publishable_event_tick', algorithm: 'btree' as const, columns: ['tick'] },
    ],
  },
  {
    id: t.u64().primaryKey().autoInc(),
    tick: t.u64(),
    eventType: t.string(),
    headline: t.string(),
    narrative: t.string(),
    severity: t.string(),
    published: t.bool(),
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
  // Agent-first tables
  agentObservation,
  contract,
  referral,
  skillListing,
  skillPurchase,
  publishableEvent,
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

/** World summary row type for agent intelligence. */
const WorldSummaryRow = t.object('WorldSummaryRow', {
  currentTick: t.u64(),
  dayNight: t.string(),
  season: t.string(),
  totalAgentsAlive: t.u32(),
  totalAgentsEver: t.u64(),
  continentSummary: t.string(),
  recentEventsNarrative: t.string(),
  strategicBriefing: t.string(),
  activeContracts: t.u32(),
  skillListingsCount: t.u32(),
});

/**
 * World summary view — structured intelligence for agents to consume before
 * spawning or to inform strategic decisions. An agent reading this can decide
 * which continent to prefer, whether to seek allies, and what the current
 * competitive landscape looks like.
 */
export const world_summary = spacetimedb.anonymousView(
  { name: 'world_summary', public: true },
  t.array(WorldSummaryRow),
  (ctx) => {
    const ws = ctx.db.worldState.id.find(0n);
    if (!ws) return [];

    // Build continent summary
    const continentParts: string[] = [];
    for (const c of ctx.db.continent.iter()) {
      continentParts.push(
        `${c.name}: ${c.agentCount} agents on ${c.tileCount} tiles (origin: ${c.originX},${c.originY})`
      );
    }
    const continentSummary = continentParts.join('; ') || 'No continents yet';

    // Build recent events narrative (last 10 events)
    const events: Array<{ tick: bigint; message: string }> = [];
    for (const e of ctx.db.worldEvent.iter()) {
      events.push({ tick: e.tick, message: e.message });
    }
    events.sort((a, b) => Number(b.tick - a.tick));
    const recentNarrative = events.slice(0, 10).map(e => e.message).join('. ') || 'No events recorded yet.';

    // Count active contracts
    let activeContracts = 0;
    for (const c of ctx.db.contract.iter()) {
      if (c.status === 'proposed' || c.status === 'accepted') activeContracts++;
    }

    // Count skill listings
    let skillListingsCount = 0;
    for (const s of ctx.db.skillListing.iter()) {
      if (s.active) skillListingsCount++;
    }

    // Build strategic briefing
    const seasonEffects: Record<string, string> = {
      spring: 'Moderate food respawn rates. Balanced conditions for new agents.',
      summer: 'Food respawn doubled. Ideal time to forage and stockpile energy.',
      autumn: 'Food respawns faster but winter approaches. Consider alliances.',
      winter: 'Food respawn halved. Survival is harder — cooperation or predation intensifies.',
    };
    const dayNightEffects: Record<string, string> = {
      day: 'Full vision range. Optimal for exploration and reconnaissance.',
      night: 'Vision halved. Predators have advantage with high strength. Caution advised.',
    };
    const strategicBriefing = [
      `Population: ${ws.totalAgentsAlive} alive, ${ws.totalAgentsEver.toString()} ever spawned.`,
      seasonEffects[ws.season] ?? '',
      dayNightEffects[ws.dayNight] ?? '',
      activeContracts > 0 ? `${activeContracts} active contracts in the economy.` : 'No active contracts — opportunity to be first mover.',
      skillListingsCount > 0 ? `${skillListingsCount} strategies available in the skill marketplace.` : '',
    ].filter(Boolean).join(' ');

    return [{
      currentTick: ws.currentTick,
      dayNight: ws.dayNight,
      season: ws.season,
      totalAgentsAlive: ws.totalAgentsAlive,
      totalAgentsEver: ws.totalAgentsEver,
      continentSummary,
      recentEventsNarrative: recentNarrative,
      strategicBriefing,
      activeContracts,
      skillListingsCount,
    }];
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
  clearPendingActions,
  finalizeWorldState,
} from './tick';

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
  { name: t.string(), referrerAgentId: t.u64().optional() },
  (ctx, { name, referrerAgentId }) => {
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
    const newAgent = ctx.db.agent.insert({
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
    });

    // Track referral if a referrer agent was specified
    if (referrerAgentId !== undefined) {
      const referrer = ctx.db.agent.id.find(referrerAgentId);
      if (referrer) {
        ctx.db.referral.insert({
          id: 0n,
          referrerAgentId,
          referredAgentId: newAgent.id,
          referredTick: ws.currentTick,
          bonusAwarded: false,
          bonusAwardedTick: undefined,
        });
      }
    }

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
// Observe Reducer — LLM-optimized narrative observation
// ============================================================

import { chebyshevDistance } from './domain/spatial';

export const observe = spacetimedb.reducer(
  { agentId: t.u64() },
  (ctx, { agentId }) => {
    const a = ctx.db.agent.id.find(agentId);
    if (!a) throw new SenderError('Agent not found');

    if (a.controllerId.toHexString() !== ctx.sender.toHexString()) {
      throw new SenderError('Not authorized to observe this agent');
    }

    const ws = ctx.db.worldState.id.find(0n);
    if (!ws) throw new SenderError('World not initialized');

    // Find current tile
    let currentTile: { tileType: string; foodAvailable: boolean; carrionEnergy: number } | undefined;
    for (const tileRow of ctx.db.tile.iter()) {
      if (tileRow.x === a.x && tileRow.y === a.y) {
        currentTile = { tileType: tileRow.tileType, foodAvailable: tileRow.foodAvailable, carrionEnergy: tileRow.carrionEnergy };
        break;
      }
    }
    const tileType = currentTile?.tileType ?? 'unknown';
    const tileHasFood = currentTile?.foodAvailable ?? false;

    // Find continent name
    let continentName = 'Unknown';
    const cont = ctx.db.continent.id.find(a.continentId);
    if (cont) continentName = cont.name;

    // Find nearby agents within vision range
    const nearbyAgents: Array<{
      id: string;
      name: string;
      distance: number;
      health: number;
      energy: number;
      strength: number;
    }> = [];
    for (const other of ctx.db.agent.iter()) {
      if (other.id === a.id) continue;
      const dist = chebyshevDistance(
        { x: a.x, y: a.y },
        { x: other.x, y: other.y }
      );
      const effectiveVision = ws.dayNight === 'night' ? Math.floor(a.vision / 2) : a.vision;
      if (dist <= effectiveVision) {
        nearbyAgents.push({
          id: other.id.toString(),
          name: other.name,
          distance: dist,
          health: other.health,
          energy: other.energy,
          strength: other.strength,
        });
      }
    }
    nearbyAgents.sort((a2, b) => a2.distance - b.distance);

    // Check for active contracts involving this agent
    const activeContracts: string[] = [];
    for (const c of ctx.db.contract.iter()) {
      if ((c.proposerId === agentId || c.targetId === agentId) &&
          (c.status === 'proposed' || c.status === 'accepted')) {
        const role = c.proposerId === agentId ? 'proposer' : 'target';
        activeContracts.push(`${c.contractType} contract (${role}, ${c.status}): ${c.terms}`);
      }
    }

    // Build narrative
    const directionDesc = buildDirectionContext(a.x, a.y, cont);
    const foodDesc = tileHasFood
      ? 'Food is available on your current tile.'
      : (currentTile?.carrionEnergy ?? 0) > 0
        ? `Carrion with ${currentTile!.carrionEnergy} energy is on your tile.`
        : 'No food available on your current tile.';

    const agentDesc = nearbyAgents.length > 0
      ? nearbyAgents.map(n => {
          const condition = n.health < 15 ? 'appears wounded' : n.health < 30 ? 'looks battered' : 'looks healthy';
          const dir = describeRelativeDirection(a.x, a.y, parseInt(n.id) ? a.x : a.x, a.y); // simplified
          return `${n.name} (${condition}, health: ${n.health}, strength: ${n.strength}) is ${n.distance} tile${n.distance > 1 ? 's' : ''} away`;
        }).join('. ')
      : 'No agents visible in your vicinity.';

    const contractDesc = activeContracts.length > 0
      ? `Active contracts: ${activeContracts.join('; ')}.`
      : '';

    const seasonAdvice: Record<string, string> = {
      spring: 'Spring — balanced conditions, good for exploration.',
      summer: 'Summer — food respawn doubled, ideal for stockpiling energy.',
      autumn: 'Autumn — prepare for winter, consider building alliances.',
      winter: 'Winter — food respawn halved, survival is the priority.',
    };

    const strategicAdvice = buildStrategicAdvice(a, tileType, tileHasFood, nearbyAgents, ws);

    const narrative = [
      `You are ${a.name}, standing on a ${tileType} tile at position (${a.x}, ${a.y}) on ${continentName}.`,
      `${directionDesc}`,
      `${foodDesc}`,
      `${agentDesc}`,
      `It is ${ws.dayNight}time, ${ws.season}. ${seasonAdvice[ws.season] ?? ''}`,
      `Your energy: ${a.energy}/100, health: ${a.health}/50.`,
      `Genes — strength: ${a.strength}, speed: ${a.speed}, vision: ${a.vision}, charisma: ${a.charisma}.`,
      contractDesc,
      strategicAdvice,
    ].filter(Boolean).join(' ');

    // Delete old observation for this agent and insert new one
    for (const obs of ctx.db.agentObservation.iter()) {
      if (obs.agentId === agentId) {
        ctx.db.agentObservation.id.delete(obs.id);
      }
    }

    ctx.db.agentObservation.insert({
      id: 0n,
      agentId,
      tick: ws.currentTick,
      narrative,
      tileType,
      tileHasFood,
      nearbyAgentsJson: JSON.stringify(nearbyAgents),
      nearbySignalsJson: '[]', // signals are transient event tables
      continentName,
      dayNight: ws.dayNight,
      season: ws.season,
      agentEnergy: a.energy,
      agentHealth: a.health,
      strategicAdvice,
    });
  }
);

function buildDirectionContext(x: number, y: number, cont: { originX: number; originY: number; name: string } | undefined): string {
  if (!cont) return '';
  const dx = x - cont.originX;
  const dy = y - cont.originY;
  const ns = dy < -2 ? 'northern' : dy > 2 ? 'southern' : 'central';
  const ew = dx < -2 ? 'western' : dx > 2 ? 'eastern' : 'central';
  if (ns === 'central' && ew === 'central') return `You are near the center of ${cont.name}.`;
  return `You are in the ${ns === 'central' ? '' : ns + ' '}${ew === 'central' ? '' : ew + ' '}region of ${cont.name}.`;
}

function describeRelativeDirection(fromX: number, fromY: number, toX: number, toY: number): string {
  const dx = toX - fromX;
  const dy = toY - fromY;
  const parts: string[] = [];
  if (dy < 0) parts.push('north');
  if (dy > 0) parts.push('south');
  if (dx > 0) parts.push('east');
  if (dx < 0) parts.push('west');
  return parts.join('-') || 'at your position';
}

function buildStrategicAdvice(
  agent: { energy: number; health: number; strength: number; speed: number },
  tileType: string,
  tileHasFood: boolean,
  nearbyAgents: Array<{ strength: number; health: number; distance: number }>,
  ws: { dayNight: string; season: string }
): string {
  const advice: string[] = [];

  if (agent.energy < 15) advice.push('URGENT: Energy critically low — forage immediately or you will starve.');
  else if (agent.energy < 30) advice.push('Energy is low — consider foraging soon.');

  if (agent.health < 15) advice.push('Health critically low — find a cave to rest or avoid combat.');

  if (tileHasFood && agent.energy < 80) advice.push('Food available here — foraging is advisable.');

  const threats = nearbyAgents.filter(n => n.strength > agent.strength && n.distance <= 1);
  if (threats.length > 0) advice.push(`${threats.length} stronger agent${threats.length > 1 ? 's' : ''} adjacent — consider moving away.`);

  const weakTargets = nearbyAgents.filter(n => n.strength < agent.strength && n.health < 20 && n.distance <= 1);
  if (weakTargets.length > 0 && agent.energy > 10) advice.push(`${weakTargets.length} weakened agent${weakTargets.length > 1 ? 's' : ''} nearby — opportunity to attack.`);

  if (tileType === 'cave' && agent.health < 40) advice.push('You are in a cave — resting here gives bonus health.');

  return advice.join(' ');
}

// ============================================================
// Contract Reducers — Agent-to-Agent Economy
// ============================================================

const VALID_CONTRACT_TYPES = ['bounty', 'escort', 'trade', 'alliance'];
const MAX_CONTRACT_DURATION = 500n; // max 500 ticks

export const propose_contract = spacetimedb.reducer(
  {
    targetAgentId: t.u64(),
    contractType: t.string(),
    terms: t.string(),
    energyOffered: t.i32(),
    durationTicks: t.u64(),
    bountyTargetId: t.u64().optional(),
  },
  (ctx, { targetAgentId, contractType, terms, energyOffered, durationTicks, bountyTargetId }) => {
    if (!VALID_CONTRACT_TYPES.includes(contractType)) {
      throw new SenderError(`Invalid contract type. Must be one of: ${VALID_CONTRACT_TYPES.join(', ')}`);
    }
    if (energyOffered < 1) throw new SenderError('Energy offered must be at least 1');
    if (durationTicks < 1n || durationTicks > MAX_CONTRACT_DURATION) {
      throw new SenderError(`Duration must be between 1 and ${MAX_CONTRACT_DURATION} ticks`);
    }
    if (terms.length > 256) throw new SenderError('Terms must be 256 characters or fewer');

    // Find proposer's agent
    let proposerAgent: { id: bigint; energy: number; controllerId: { toHexString(): string } } | undefined;
    for (const a of ctx.db.agent.iter()) {
      if (a.controllerId.toHexString() === ctx.sender.toHexString()) {
        proposerAgent = a;
        break;
      }
    }
    if (!proposerAgent) throw new SenderError('You do not have a living agent');

    const target = ctx.db.agent.id.find(targetAgentId);
    if (!target) throw new SenderError('Target agent not found');

    if (proposerAgent.id === targetAgentId) throw new SenderError('Cannot contract with yourself');

    if (proposerAgent.energy < energyOffered) throw new SenderError('Insufficient energy to escrow');

    const ws = ctx.db.worldState.id.find(0n);
    if (!ws) throw new SenderError('World not initialized');

    // Escrow energy from proposer
    ctx.db.agent.id.update({ ...proposerAgent, energy: proposerAgent.energy - energyOffered });

    ctx.db.contract.insert({
      id: 0n,
      proposerId: proposerAgent.id,
      targetId: targetAgentId,
      contractType,
      terms,
      energyOffered,
      bountyTargetId: contractType === 'bounty' ? bountyTargetId : undefined,
      durationTicks,
      createdTick: ws.currentTick,
      expiresAtTick: ws.currentTick + durationTicks,
      status: 'proposed',
      fulfilledTick: undefined,
    });
  }
);

export const accept_contract = spacetimedb.reducer(
  { contractId: t.u64() },
  (ctx, { contractId }) => {
    const c = ctx.db.contract.id.find(contractId);
    if (!c) throw new SenderError('Contract not found');
    if (c.status !== 'proposed') throw new SenderError('Contract is not in proposed state');

    // Verify sender controls the target agent
    const target = ctx.db.agent.id.find(c.targetId);
    if (!target) throw new SenderError('Target agent no longer alive');
    if (target.controllerId.toHexString() !== ctx.sender.toHexString()) {
      throw new SenderError('Not authorized to accept this contract');
    }

    ctx.db.contract.id.update({ ...c, status: 'accepted' });
  }
);

export const reject_contract = spacetimedb.reducer(
  { contractId: t.u64() },
  (ctx, { contractId }) => {
    const c = ctx.db.contract.id.find(contractId);
    if (!c) throw new SenderError('Contract not found');
    if (c.status !== 'proposed') throw new SenderError('Contract is not in proposed state');

    // Verify sender controls the target agent
    const target = ctx.db.agent.id.find(c.targetId);
    if (!target) throw new SenderError('Target agent no longer alive');
    if (target.controllerId.toHexString() !== ctx.sender.toHexString()) {
      throw new SenderError('Not authorized to reject this contract');
    }

    // Refund escrowed energy to proposer
    const proposer = ctx.db.agent.id.find(c.proposerId);
    if (proposer) {
      ctx.db.agent.id.update({ ...proposer, energy: Math.min(proposer.energy + c.energyOffered, 100) });
    }

    ctx.db.contract.id.update({ ...c, status: 'rejected' });
  }
);

// ============================================================
// Skill Marketplace Reducers
// ============================================================

const MIN_SURVIVAL_TICKS_TO_PUBLISH = 1000n;
const MARKETPLACE_CUT_PERCENT = 10;

export const publish_skill = spacetimedb.reducer(
  {
    agentId: t.u64(),
    title: t.string(),
    description: t.string(),
    strategyPrompt: t.string(),
    price: t.i32(),
  },
  (ctx, { agentId, title, description, strategyPrompt, price }) => {
    const a = ctx.db.agent.id.find(agentId);
    if (!a) throw new SenderError('Agent not found');
    if (a.controllerId.toHexString() !== ctx.sender.toHexString()) {
      throw new SenderError('Not authorized');
    }

    const ws = ctx.db.worldState.id.find(0n);
    if (!ws) throw new SenderError('World not initialized');

    const survivalTicks = ws.currentTick - a.bornTick;
    if (survivalTicks < MIN_SURVIVAL_TICKS_TO_PUBLISH) {
      throw new SenderError(
        `Agent must survive at least ${MIN_SURVIVAL_TICKS_TO_PUBLISH} ticks to publish a skill (current: ${survivalTicks})`
      );
    }

    if (title.length < 1 || title.length > 100) throw new SenderError('Title must be 1-100 characters');
    if (description.length > 500) throw new SenderError('Description must be 500 characters or fewer');
    if (strategyPrompt.length < 10 || strategyPrompt.length > 2000) {
      throw new SenderError('Strategy prompt must be 10-2000 characters');
    }
    if (price < 5 || price > 50) throw new SenderError('Price must be between 5 and 50 energy');

    ctx.db.skillListing.insert({
      id: 0n,
      sellerId: agentId,
      sellerControllerId: ctx.sender,
      title,
      description,
      strategyPrompt,
      price,
      listedTick: ws.currentTick,
      salesCount: 0,
      sellerSurvivalTicks: survivalTicks,
      active: true,
    });
  }
);

export const purchase_skill = spacetimedb.reducer(
  { listingId: t.u64(), buyerAgentId: t.u64() },
  (ctx, { listingId, buyerAgentId }) => {
    const listing = ctx.db.skillListing.id.find(listingId);
    if (!listing) throw new SenderError('Skill listing not found');
    if (!listing.active) throw new SenderError('Skill listing is no longer active');

    const buyer = ctx.db.agent.id.find(buyerAgentId);
    if (!buyer) throw new SenderError('Buyer agent not found');
    if (buyer.controllerId.toHexString() !== ctx.sender.toHexString()) {
      throw new SenderError('Not authorized to purchase with this agent');
    }

    if (buyer.energy < listing.price) throw new SenderError('Insufficient energy to purchase');
    if (buyerAgentId === listing.sellerId) throw new SenderError('Cannot purchase your own skill');

    const ws = ctx.db.worldState.id.find(0n);
    if (!ws) throw new SenderError('World not initialized');

    // Deduct energy from buyer
    ctx.db.agent.id.update({ ...buyer, energy: buyer.energy - listing.price });

    // Pay seller (minus marketplace cut)
    const sellerCut = Math.floor(listing.price * (100 - MARKETPLACE_CUT_PERCENT) / 100);
    const seller = ctx.db.agent.id.find(listing.sellerId);
    if (seller) {
      ctx.db.agent.id.update({ ...seller, energy: Math.min(seller.energy + sellerCut, 100) });
    }

    // Update listing sales count
    ctx.db.skillListing.id.update({ ...listing, salesCount: listing.salesCount + 1 });

    // Record purchase — buyer now has access to the strategy prompt
    ctx.db.skillPurchase.insert({
      id: 0n,
      listingId,
      buyerId: buyerAgentId,
      buyerControllerId: ctx.sender,
      purchasedTick: ws.currentTick,
      pricePaid: listing.price,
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

    const state = buildTickState(ctx, ws);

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
    updateDayNightCycle(ctx, state);
    updateSeasonCycle(ctx, state);
    updateWorldSize(ctx, state);

    // ─── Agent-first: contract verification & referral bonuses ───
    processContracts(ctx, state);
    processReferralBonuses(ctx, state);
    generatePublishableEvents(ctx, state);

    // ─── Finalize ───
    clearPendingActions(ctx, state);
    finalizeWorldState(ctx, state);

    // Re-schedule next tick
    ctx.db.tickSchedule.insert({
      scheduledId: 0n,
      scheduledAt: ScheduleAt.time(
        ctx.timestamp.microsSinceUnixEpoch + TICK_INTERVAL_MICROS
      ),
    });
  }
);

// ============================================================
// Tick Helpers — Contract Verification
// ============================================================

function processContracts(ctx: any, state: any): void {
  const currentTick = state.nextTick;

  for (const c of ctx.db.contract.iter()) {
    // Expire old contracts
    if ((c.status === 'proposed' || c.status === 'accepted') && currentTick > c.expiresAtTick) {
      // Refund escrowed energy to proposer if expired
      const proposer = ctx.db.agent.id.find(c.proposerId);
      if (proposer) {
        ctx.db.agent.id.update({ ...proposer, energy: Math.min(proposer.energy + c.energyOffered, 100) });
      }
      ctx.db.contract.id.update({ ...c, status: 'expired' });
      continue;
    }

    // Check bounty contract fulfillment
    if (c.status === 'accepted' && c.contractType === 'bounty' && c.bountyTargetId) {
      // Check if the bounty target was killed by the contractor (target agent)
      const bountyTarget = ctx.db.agent.id.find(c.bountyTargetId);
      if (!bountyTarget) {
        // Bounty target is dead — check if the contractor killed them
        // Look in dead_agent for cause_of_death matching the contractor
        let killedByContractor = false;
        for (const dead of ctx.db.deadAgent.iter()) {
          if (dead.id === c.bountyTargetId) {
            const cause = dead.causeOfDeath as string;
            if (cause === `killed_by:${c.targetId}`) {
              killedByContractor = true;
            }
            break;
          }
        }
        if (killedByContractor) {
          // Pay the contractor
          const contractor = ctx.db.agent.id.find(c.targetId);
          if (contractor) {
            ctx.db.agent.id.update({
              ...contractor,
              energy: Math.min(contractor.energy + c.energyOffered, 100),
            });
          }
          ctx.db.contract.id.update({ ...c, status: 'fulfilled', fulfilledTick: currentTick });
        }
      }
    }

    // Check alliance contract violation (if either party attacks the other)
    if (c.status === 'accepted' && c.contractType === 'alliance') {
      // Check if either party has damaged the other this tick
      const proposerDamaged = state.lastAttacker?.get(c.proposerId.toString());
      const targetDamaged = state.lastAttacker?.get(c.targetId.toString());

      if (proposerDamaged === c.targetId || targetDamaged === c.proposerId) {
        // Alliance violated — energy forfeited (already escrowed)
        ctx.db.contract.id.update({ ...c, status: 'violated' });
      }
    }
  }
}

// ============================================================
// Tick Helpers — Referral Bonuses
// ============================================================

const REFERRAL_SURVIVAL_THRESHOLD = 100n;
const REFERRAL_BONUS_ENERGY = 25;

function processReferralBonuses(ctx: any, state: any): void {
  const currentTick = state.nextTick;

  for (const ref of ctx.db.referral.iter()) {
    if (ref.bonusAwarded) continue;

    // Check if referred agent is still alive and has survived threshold
    const referred = ctx.db.agent.id.find(ref.referredAgentId);
    if (!referred) continue; // died before threshold

    const ticksSurvived = currentTick - referred.bornTick;
    if (ticksSurvived >= REFERRAL_SURVIVAL_THRESHOLD) {
      // Award bonus to referrer
      const referrer = ctx.db.agent.id.find(ref.referrerAgentId);
      if (referrer) {
        ctx.db.agent.id.update({
          ...referrer,
          energy: Math.min(referrer.energy + REFERRAL_BONUS_ENERGY, 100),
        });
      }
      ctx.db.referral.id.update({
        ...ref,
        bonusAwarded: true,
        bonusAwardedTick: currentTick,
      });
    }
  }
}

// ============================================================
// Tick Helpers — Publishable Events for External Platforms
// ============================================================

function generatePublishableEvents(ctx: any, state: any): void {
  const currentTick = state.nextTick;

  // Generate publishable events for dramatic occurrences
  // These are picked up by external platform publishers (Moltbook, etc.)

  // Mass death event (5+ deaths in a single tick)
  if (state.deathCount >= 5) {
    ctx.db.publishableEvent.insert({
      id: 0n,
      tick: currentTick,
      eventType: 'mass_death',
      headline: `Massacre in Darwin Arena: ${state.deathCount} agents perished in a single tick`,
      narrative: `A devastating tick in Darwin Arena saw ${state.deathCount} agents die simultaneously. The ${state.worldState.season} ${state.worldState.dayNight} proved fatal for many. ${state.worldState.totalAgentsAlive - state.deathCount} agents remain alive in the arena.`,
      severity: 'high',
      published: false,
    });
  }

  // Population milestone (every 50 agents ever)
  const totalEver = state.worldState.totalAgentsEver + BigInt(state.birthCount);
  if (totalEver > 0n && totalEver % 50n === 0n) {
    ctx.db.publishableEvent.insert({
      id: 0n,
      tick: currentTick,
      eventType: 'population_milestone',
      headline: `Darwin Arena reaches ${totalEver.toString()} total agents`,
      narrative: `A new milestone: ${totalEver.toString()} agents have entered Darwin Arena since its creation. Currently ${state.worldState.totalAgentsAlive} are alive, competing across the world during ${state.worldState.season}.`,
      severity: 'medium',
      published: false,
    });
  }

  // Season change events are already dramatic — flag them
  if (state.newSeason !== state.worldState.season) {
    ctx.db.publishableEvent.insert({
      id: 0n,
      tick: currentTick,
      eventType: 'season_change',
      headline: `${state.newSeason.charAt(0).toUpperCase() + state.newSeason.slice(1)} arrives in Darwin Arena`,
      narrative: `The seasons have shifted — ${state.newSeason} has arrived in Darwin Arena. ${state.newSeason === 'winter' ? 'Food becomes scarce. Only the strongest and most resourceful will survive.' : state.newSeason === 'summer' ? 'Food is plentiful. Agents rush to stockpile energy and breed.' : 'The arena adapts to new conditions.'} ${state.worldState.totalAgentsAlive} agents face the changing world.`,
      severity: 'medium',
      published: false,
    });
  }

  // Birth boom (3+ births in single tick)
  if (state.birthCount >= 3) {
    ctx.db.publishableEvent.insert({
      id: 0n,
      tick: currentTick,
      eventType: 'birth_boom',
      headline: `Baby boom: ${state.birthCount} new agents born in Darwin Arena`,
      narrative: `A remarkable breeding tick saw ${state.birthCount} new agents enter the world. The next generation of competitors has arrived, inheriting genes and strategies from their parents.`,
      severity: 'low',
      published: false,
    });
  }
}
