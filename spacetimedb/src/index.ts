import { schema, table, t } from 'spacetimedb/server';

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

/** Transient messages. Cleaned up after 10 ticks. */
const signal = table(
  {
    name: 'signal',
    public: true,
    indexes: [
      { name: 'signal_tick', algorithm: 'btree' as const, columns: ['tick'] },
    ],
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
  worldState,
  agent,
  deadAgent,
  tile,
  continent,
  signal,
  worldEvent,
  giftLog,
  tickSchedule,
});

export default spacetimedb;

// ============================================================
// Lifecycle Hooks
// ============================================================

export const init = spacetimedb.init((_ctx) => {});
export const onConnect = spacetimedb.clientConnected((_ctx) => {});
export const onDisconnect = spacetimedb.clientDisconnected((_ctx) => {});

// ============================================================
// Tick Reducer (scheduled)
// ============================================================

export const tick_update = spacetimedb.reducer(
  { arg: tickSchedule.rowType },
  (_ctx, { arg: _arg }) => {
    // Will be implemented in Phase 4
  }
);
