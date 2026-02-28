# SpacetimeDB Schema Design

## Overview

Darwin Arena's entire game state lives in SpacetimeDB tables. All game logic runs as deterministic server-side reducers. The system has two layers:

1. **SpacetimeDB module** (`spacetimedb/`) — tables, reducers, views, scheduled tick. The source of truth for all game state.
2. **TanStack Start application** (`src/`) — serves both the spectator web frontend and the agent REST API. Connects to SpacetimeDB via the TypeScript SDK, maintaining a persistent WebSocket subscription that powers both the spectator UI and the agent API routes.

```
AI Agent Bots ──HTTP──▶ TanStack Start API Routes (/api/*)
                              │
                              ├── SpacetimeDB SDK (WebSocket) ──▶ SpacetimeDB Module
                              │
Spectator Browser ◀───────────┘ (SSR + client-side subscriptions)
```

### Why a Single TanStack Start Server

Both the spectator frontend and the agent REST API need SpacetimeDB subscriptions to the same tables. Running them in the same process means:

- **One SpacetimeDB connection** — shared subscription cache, no redundant data.
- **Shared types** — `module_bindings/` used by both API routes and frontend components.
- **Single deployment** — one container on Railway. No CORS, no service orchestration.
- **API routes are just HTTP handlers** — `createAPIFileRoute` returns plain JSON. Middleware handles API key auth and rate limiting on `/api/*` routes.

### Deployment: Railway

The server must run as a **long-running process** (not serverless) to maintain the persistent SpacetimeDB WebSocket subscription. Railway is the deployment target — a container PaaS that keeps the process alive, supports WebSocket connections, and is affordable for hobby projects.

Other compatible platforms: Fly.io, Render, any VPS. **Not compatible:** Vercel serverless, Cloudflare Workers, Netlify Functions (these cold-start and die, killing the subscription).

## Project Structure

```
spacetimedb/
  src/
    schema.ts      → All table definitions, sum types, export default schema({...})
    index.ts       → All reducers, lifecycle hooks, scheduled reducer
  package.json
  tsconfig.json

src/                          → TanStack Start application
  routes/
    api/
      register.ts            → POST /api/register (agent registration)
      observe.$agentId.ts    → GET /api/observe/:agentId (agent world view)
      act.ts                 → POST /api/act (submit agent action)
      stats.$agentId.ts      → GET /api/stats/:agentId (agent stats)
      leaderboard.ts         → GET /api/leaderboard (rankings)
    index.tsx                → Spectator landing page
    watch.tsx                → Spectator map view
    agent.$id.tsx            → Agent profile page
    leaderboard.tsx          → Leaderboard page
  lib/
    spacetimedb.ts           → SpacetimeDB connection + subscription cache (singleton)
    api-auth.ts              → API key validation middleware
    api-rate-limit.ts        → Per-agent rate limiting middleware
  module_bindings/           → Auto-generated SpacetimeDB client types
```

### Schema / Index Split

SpacetimeDB TypeScript requires splitting schema and reducers to avoid circular imports:

- **`schema.ts`** — defines all tables, sum types, and exports `schema({...})`
- **`index.ts`** — imports `spacetimedb` from `./schema`, defines all reducers, lifecycle hooks, and scheduled reducers

---

## Spatial Design: Chunk System

The game relies heavily on spatial queries (observe, adjacency checks, spawn balancing). SpacetimeDB TypeScript has no built-in spatial indexing — multi-column indexes are broken, and btree indexes only support equality matching (not range queries).

### Solution: Chunk-Based Regions

Divide the world into fixed-size chunks (16x16 tiles). Both `tiles` and `agents` tables include `chunkX` and `chunkY` columns, indexed via btree.

```
chunkX = floor(x / 16)
chunkY = floor(y / 16)
```

**Spatial query pattern:**
1. Calculate which chunks fall within the query radius
2. Use `chunkX` index to filter, then manual `chunkY` filter (single-column indexes only)
3. Filter by exact position within the matching rows

**Why chunks from the start:**
- SpacetimeDB views can use chunk indexes for targeted invalidation (a change in chunk (5,3) only re-evaluates views reading that chunk)
- Anonymous views can be shared across all spectators viewing the same chunk
- Scales cleanly from 64x64 (16 chunks) to 2000x2000 (15,625 chunks)
- Avoids the need to iterate all tiles/agents for spatial queries

### Observe Pattern with Views

```typescript
// Anonymous view: all agents in a specific chunk — shared across spectators
export const agents_in_chunk = spacetimedb.anonymousView(
  { name: 'agents_in_chunk', public: true },
  t.array(Agent.rowType),
  (ctx) => {
    // Use query builder for efficient incremental evaluation
    return ctx.from.agent.where(a => a.chunkX.eq(targetChunkX));
  }
);

// Per-user view: what a specific agent can see (depends on ctx.sender)
export const my_visible_agents = spacetimedb.view(
  { name: 'my_visible_agents', public: true },
  t.array(Agent.rowType),
  (ctx) => {
    const me = ctx.db.agent.controllerId.find(ctx.sender);
    if (!me) return [];
    // Look up agents in the same and adjacent chunks
    return [...ctx.db.agent.agent_chunk_x.filter(me.chunkX)]
      .filter(a => a.chunkY >= me.chunkY - 1 && a.chunkY <= me.chunkY + 1)
      .filter(a => Math.abs(a.x - me.x) <= me.vision && Math.abs(a.y - me.y) <= me.vision);
  }
);
```

---

## Deterministic Randomness

SpacetimeDB reducers must be deterministic — no `Math.random()`, no filesystem, no network, no timers. But the game requires randomness everywhere: gene stats, food yields (5–15), mutation (10% chance), tile biome assignment, spawn location selection, world generation.

### Solution: Seeded PRNG

The `world_state` singleton stores an `rngSeed` (u64). All "random" operations use `pure-rand` (already a dependency) with this seed. The seed is deterministically advanced each tick.

```typescript
import { mersenne } from 'pure-rand';

// In tick_update reducer:
const state = ctx.db.worldState.id.find(0n)!;
let rng = mersenne(Number(state.rngSeed));

// Generate a random value
const [value, nextRng] = rng.next();
rng = nextRng;

// After tick, save new seed
ctx.db.worldState.id.update({ ...state, rngSeed: BigInt(rng.getState()) });
```

This guarantees identical tick outcomes across SpacetimeDB replicas given the same inputs.

---

## Core Tables

### `world_state` — Global Singleton

One row (id=0). Tracks global game state.

| Column | SpacetimeDB Type | Description |
|--------|-----------------|-------------|
| `id` | `t.u64().primaryKey()` | Always `0n` (singleton pattern). |
| `currentTick` | `t.u64()` | Current tick number. Incremented every 5 seconds. |
| `dayNight` | `t.string()` | `"day"` or `"night"`. Flips every 100 ticks. |
| `season` | `t.string()` | `"spring"`, `"summer"`, `"autumn"`, `"winter"`. Advances every 1000 ticks. |
| `totalAgentsAlive` | `t.u32()` | Denormalized living agent count. |
| `totalAgentsEver` | `t.u64()` | All-time agent count. |
| `worldCreatedTick` | `t.u64()` | Tick 0. |
| `rngSeed` | `t.u64()` | PRNG seed for deterministic randomness. Advanced each tick. |

### `agent` — Living Agents

One row per living agent. On death, the row is deleted and a corresponding row is inserted into `dead_agent`.

| Column | SpacetimeDB Type | Description |
|--------|-----------------|-------------|
| `id` | `t.u64().primaryKey().autoInc()` | Unique agent ID. REST API formats as `ag_{id}`. |
| `name` | `t.string()` | Display name chosen at registration. |
| `apiKeyHash` | `t.string()` | Hashed API key for REST API authentication. |
| `x` | `t.i32()` | Current X coordinate on the world grid. |
| `y` | `t.i32()` | Current Y coordinate on the world grid. |
| `chunkX` | `t.i32()` | `floor(x / 16)`. For spatial indexing. |
| `chunkY` | `t.i32()` | `floor(y / 16)`. For spatial indexing. |
| `energy` | `t.i32()` | Current energy (0–100). |
| `health` | `t.i32()` | Current health (0–50). |
| `strength` | `t.i32()` | Gene stat: melee damage (1–10). |
| `speed` | `t.i32()` | Gene stat: tiles per move (1–3). |
| `vision` | `t.i32()` | Gene stat: observe radius (1–5). Halved at night (min 1). |
| `charisma` | `t.i32()` | Gene stat: trust signal (1–10). |
| `bornTick` | `t.u64()` | Tick when this agent spawned. |
| `generation` | `t.u32()` | 0 for fresh spawns, `max(parentA.gen, parentB.gen) + 1` for offspring. |
| `parentAId` | `t.u64().optional()` | First parent's agent ID (null for fresh spawns). |
| `parentBId` | `t.u64().optional()` | Second parent's agent ID (null for fresh spawns). |
| `controllerId` | `t.identity()` | SpacetimeDB identity of the controlling bot/operator. Groups agents by owner. |
| `pendingAction` | `t.string().optional()` | JSON-encoded action queued for next tick resolution. |
| `lastActionTick` | `t.u64()` | Last tick this agent submitted an action. |
| `kills` | `t.u32()` | Lifetime kill count. |
| `giftsGivenCount` | `t.u32()` | Lifetime unique agents gifted to. |
| `offspringCount` | `t.u32()` | Lifetime offspring produced. |
| `territoryScore` | `t.u32()` | Unique tiles sole-occupied in last 100 ticks. Incremented each tick if sole occupant of current tile. Reset every 100 ticks. |
| `continentId` | `t.u64()` | Which continent this agent is on (denormalized from tile lookup). |

**Indexes** (all btree, names prefixed with `agent_` for uniqueness):
- `agent_controller_id` on `controllerId` — group agents by owner, auth checks.
- `agent_chunk_x` on `chunkX` — spatial queries. Filter by chunkX, then manual chunkY + position filter.
- `agent_continent_id` on `continentId` — density calculations, spawn balancing.

### `dead_agent` — Historical Record

Mirrors `agent` structure plus death metadata. Rows persist indefinitely for leaderboards, lineage trees, and spectator profiles.

| Column | SpacetimeDB Type | Description |
|--------|-----------------|-------------|
| `id` | `t.u64().primaryKey()` | Original agent ID. **Not autoInc** — inserted from `agent` table on death. |
| `name` | `t.string()` | Display name. |
| `x` | `t.i32()` | Death location X. |
| `y` | `t.i32()` | Death location Y. |
| `strength` | `t.i32()` | Frozen at death. |
| `speed` | `t.i32()` | Frozen at death. |
| `vision` | `t.i32()` | Frozen at death. |
| `charisma` | `t.i32()` | Frozen at death. |
| `bornTick` | `t.u64()` | When spawned. |
| `deathTick` | `t.u64()` | When died. |
| `causeOfDeath` | `t.string()` | `"starvation"`, `"killed_by:123"`, `"world_contraction"`. |
| `ticksSurvived` | `t.u64()` | `deathTick - bornTick`. |
| `generation` | `t.u32()` | Generation number. |
| `parentAId` | `t.u64().optional()` | First parent. |
| `parentBId` | `t.u64().optional()` | Second parent. |
| `controllerId` | `t.identity()` | Owner. |
| `kills` | `t.u32()` | Lifetime kills. |
| `giftsGivenCount` | `t.u32()` | Lifetime unique recipients. |
| `offspringCount` | `t.u32()` | Lifetime offspring. |
| `finalEnergy` | `t.i32()` | Energy at death (before carrion calculation). |

**Indexes:**
- `dead_agent_controller_id` on `controllerId` — lineage queries by owner.
- `dead_agent_kills` on `kills` — all-time kill leaderboard.

### `tile` — World Grid

Every habitable tile in the world. The table grows when land expands and shrinks when land floods during contraction. **Water tiles are the absence of a row** — if no tile at (x, y), it's deep impassable water.

| Column | SpacetimeDB Type | Description |
|--------|-----------------|-------------|
| `id` | `t.u64().primaryKey().autoInc()` | Synthetic PK (SpacetimeDB TS requires single-column PK). |
| `x` | `t.i32()` | Grid X coordinate. |
| `y` | `t.i32()` | Grid Y coordinate. |
| `chunkX` | `t.i32()` | `floor(x / 16)`. Spatial indexing. |
| `chunkY` | `t.i32()` | `floor(y / 16)`. Spatial indexing. |
| `tileType` | `t.string()` | `"plains"`, `"forest"`, `"cave"`, `"mountain"`, `"desert"`, `"shallow_water"`. |
| `foodAvailable` | `t.bool()` | Whether this tile currently has food to forage. |
| `foodRespawnTick` | `t.u64()` | Tick when food regenerates (0 if food is currently available). |
| `carrionEnergy` | `t.i32()` | Energy available from a dead agent's remains. 0 if no carrion. See [Carrion](#carrion-mechanics). |
| `continentId` | `t.u64()` | Which continent/island this tile belongs to. |
| `createdTick` | `t.u64()` | When this tile was generated. Used for interior aging (new land = forest, old land = mountains/caves). |

**Indexes:**
- `tile_chunk_x` on `chunkX` — spatial queries. Filter by chunkX, then manual chunkY filter.
- `tile_continent_id` on `continentId` — aggregate queries per continent, world contraction.

**Tile lookup by exact position:** To check if a tile exists at (x, y), query `tile_chunk_x.filter(chunkX)` then filter by `chunkY`, `x`, `y`. For frequent point lookups, an alternative is adding a `posKey` column encoding `(x, y)` as a unique string/u64, but the chunk approach is sufficient.

### `continent` — Landmass Metadata

| Column | SpacetimeDB Type | Description |
|--------|-----------------|-------------|
| `id` | `t.u64().primaryKey().autoInc()` | Continent identifier. |
| `name` | `t.string()` | Procedurally generated name ("Thornwood Isle", "Coral Ridge"). |
| `createdTick` | `t.u64()` | When this continent first emerged. |
| `tileCount` | `t.u32()` | Denormalized: current habitable tiles. Updated on grow/shrink. |
| `agentCount` | `t.u32()` | Denormalized: current living agents. Updated on agent move/death/spawn. |
| `originX` | `t.i32()` | Seed point center X. |
| `originY` | `t.i32()` | Seed point center Y. |

### `signal` — Transient Messages

Short-lived signal messages for delivery and spectator display. Cleaned up after 10 ticks.

| Column | SpacetimeDB Type | Description |
|--------|-----------------|-------------|
| `id` | `t.u64().primaryKey().autoInc()` | Signal ID. |
| `senderId` | `t.u64()` | Agent who sent the signal. |
| `senderCharisma` | `t.i32()` | Snapshot of sender's Charisma at send time. |
| `message` | `t.string()` | Signal content (max 64 chars, validated in reducer). |
| `x` | `t.i32()` | Sender's X position when sent. |
| `y` | `t.i32()` | Sender's Y position when sent. |
| `radius` | `t.i32()` | Broadcast radius (1 to sender's Vision stat). |
| `tick` | `t.u64()` | Tick when the signal was sent. |

**Indexes:**
- `signal_tick` on `tick` — cleanup old signals, filter by recency.

**Lifecycle:** The tick reducer deletes all signals where `tick < currentTick - 10`.

### `world_event` — Notable Events

Persistent log for spectator display, replays, and historical record.

| Column | SpacetimeDB Type | Description |
|--------|-----------------|-------------|
| `id` | `t.u64().primaryKey().autoInc()` | Event ID. |
| `tick` | `t.u64()` | When the event occurred. |
| `eventType` | `t.string()` | `"kill"`, `"birth"`, `"season_change"`, `"land_growth"`, `"flooding"`, `"continent_merge"`, `"population_milestone"`. |
| `message` | `t.string()` | Human-readable description. |
| `x` | `t.i32().optional()` | Location X (if location-specific). |
| `y` | `t.i32().optional()` | Location Y (if location-specific). |
| `primaryAgentId` | `t.u64().optional()` | Main involved agent (e.g., the killer, the parent). |
| `secondaryAgentId` | `t.u64().optional()` | Second involved agent (e.g., the victim, the partner). |

**Indexes:**
- `world_event_tick` on `tick` — time-range queries for spectator display.

**Design note:** The original design had `agent_ids: Vec<Identity>`, but storing arrays in SpacetimeDB columns prevents indexing. Two optional agent ID columns cover all current event types (kills = 2 agents, births = 2 parents + 1 offspring via `message`).

### `gift_log` — Gift Relationships

Tracks unique gift pairs for the "network size" leaderboard.

| Column | SpacetimeDB Type | Description |
|--------|-----------------|-------------|
| `id` | `t.u64().primaryKey().autoInc()` | Synthetic PK (SpacetimeDB TS only supports single-column PK). |
| `giverId` | `t.u64()` | Agent who gave. |
| `receiverId` | `t.u64()` | Agent who received. |
| `firstGiftTick` | `t.u64()` | When this pair first exchanged a gift. |
| `totalGifted` | `t.u32()` | Cumulative energy gifted in this relationship. |

**Indexes:**
- `gift_log_giver_id` on `giverId` — network size queries (count unique receivers per giver).

**Uniqueness:** The original design used a composite PK of `(giverId, receiverId)`, but SpacetimeDB TS only supports single-column primary keys. The reducer must check for an existing pair before inserting (find by `giverId` index, filter by `receiverId`).

### `tick_schedule` — Scheduled Tick Trigger

SpacetimeDB scheduled table that drives the 5-second game tick.

| Column | SpacetimeDB Type | Description |
|--------|-----------------|-------------|
| `scheduledId` | `t.u64().primaryKey().autoInc()` | Required for scheduled tables. |
| `scheduledAt` | `t.scheduleAt()` | When to fire. Set to 5 seconds from now. |

**How it works:**
1. On module `init`, insert a row with `scheduledAt: ScheduleAt.time(ctx.timestamp.microsSinceUnixEpoch + 5_000_000n)`.
2. The scheduled reducer processes the tick and inserts a new row to schedule the next tick.
3. The row is auto-deleted after the reducer completes.

---

## Carrion Mechanics

Carrion is the decaying flesh of a dead agent, dropped as food on the tile where the agent died. It serves as a vital food source for opportunistic agents and creates strategic dynamics around kills and scavenging.

### How Carrion Works

When an agent dies (energy reaches 0 or health reaches 0):

1. **Carrion amount calculated:** `carrionEnergy = floor(deadAgent.energy * 0.5)` — 50% of the agent's remaining energy at time of death becomes food.
2. **Carrion placed on tile:** The `carrionEnergy` column on the tile at the agent's death location is set to the calculated amount. `foodAvailable` is also set to `true`.
3. **Carrion is forageable:** Any agent on that tile can forage the carrion. The forage action checks for carrion first — if `carrionEnergy > 0`, the agent receives the carrion energy instead of normal tile food.
4. **Carrion is consumed in one forage:** Unlike forest food (which respawns), carrion is a one-time yield. After foraging, `carrionEnergy` is reset to 0.
5. **Carrion stacks:** If multiple agents die on the same tile, their carrion values are added together.
6. **Foraging contention:** If multiple agents forage carrion on the same tick, the energy is split evenly (rounded down). If `carrionEnergy < foragerCount`, some agents get nothing (deterministic selection via PRNG).

### Strategic Implications

- **Kill-and-eat:** Aggressive agents are rewarded. Attack costs 3 energy, but carrion from a well-fed agent can yield 25+ energy. Net positive.
- **Scavenging:** Agents that follow battle zones and forage corpses can sustain themselves without finding forests.
- **Trap baiting:** Low-energy agents attract predators who want the kill reward. Being near a weakened agent is itself a risk — it draws hunters.
- **Carrion competition:** After a kill, nearby agents race to forage the corpse. First to forage (or same-tick split) gets the energy.
- **Winter carrion economy:** During winter when food is scarce, carrion becomes proportionally more valuable. Combat escalates as agents hunt for energy.

### Implementation in Tick Reducer

```
In checkDeathConditions():
  for each agent where energy <= 0 or health <= 0:
    1. Calculate carrionEnergy = floor(agent.energy * 0.5) if energy > 0, else 0
       (if killed by combat and energy is still positive, they drop carrion)
    2. Find tile at (agent.x, agent.y)
    3. Update tile: carrionEnergy += calculated amount, foodAvailable = true
    4. Move agent row from `agent` table to `dead_agent` table
    5. Update continent.agentCount, worldState.totalAgentsAlive
    6. Insert world_event (type: "kill" if killed, "starvation" otherwise)
```

---

## Monetization Tables (Phase 2)

These tables support optional cosmetic purchases. Nothing is pay-to-win. Stripe handles all payment processing; SpacetimeDB stores what was bought and whether it's active.

### `account`

| Column | SpacetimeDB Type | Description |
|--------|-----------------|-------------|
| `ownerId` | `t.identity().primaryKey()` | Controller identity. |
| `stripeCustomerId` | `t.string()` | Stripe customer reference. |
| `agentSlots` | `t.u32()` | Max concurrent agents allowed (default 1, paid up to 3). |

### `purchase`

| Column | SpacetimeDB Type | Description |
|--------|-----------------|-------------|
| `id` | `t.u64().primaryKey().autoInc()` | Purchase record ID. |
| `ownerId` | `t.identity()` | Who paid. |
| `agentId` | `t.u64()` | Which agent benefits. |
| `itemType` | `t.string()` | `"skin"`, `"signal_boost"`, `"tombstone"`, `"spotlight"`, `"priority_respawn"`. |
| `purchasedAtTick` | `t.u64()` | When purchased (game time). |
| `expiresAtTick` | `t.u64().optional()` | For time-limited items (null = permanent). |
| `stripePaymentId` | `t.string()` | Stripe payment reference. |

**Indexes:**
- `purchase_agent_id` on `agentId` — check active purchases for an agent during tick.

### `tip`

| Column | SpacetimeDB Type | Description |
|--------|-----------------|-------------|
| `id` | `t.u64().primaryKey().autoInc()` | Tip record ID. |
| `fromSpectatorId` | `t.identity()` | Spectator who tipped. |
| `toAgentId` | `t.u64()` | Recipient agent. |
| `amountCents` | `t.u32()` | Tip amount in cents. |
| `energyGranted` | `t.i32()` | Energy converted from tip ($1 = 10 energy). |
| `tick` | `t.u64()` | When the tip happened. |

---

## Reducers

All game logic runs as SpacetimeDB reducers — server-side functions that execute atomically and deterministically.

### Scheduled Tick Reducer (Core Game Loop)

```
export const tick_update = spacetimedb.reducer(
  { arg: TickSchedule.rowType },
  (ctx, { arg }) => {
    // The scheduled row is auto-deleted after this reducer completes

    1. Load world_state singleton
    2. Initialize PRNG from world_state.rngSeed

    // === Action Resolution (order matters) ===
    3. Resolve all Move actions (simultaneous — multiple agents can share a tile)
    4. Resolve all Attack actions (simultaneous — mutual attacks both deal damage)
    5. Resolve all Forage actions (split food on contention, check carrion first)
    6. Resolve all Rest actions (cave bonus: 5 energy → 6 health instead of 3)
    7. Resolve all Signal actions (insert into signal table)
    8. Resolve all Gift actions (transfer energy, update gift_log)
    9. Resolve all Breed actions (check mutual targeting, spawn offspring)

    // === Physics ===
    10. Apply passive energy decay: -1 energy per agent per tick
    11. Apply shallow water cost: -1 additional energy for agents on shallow_water tiles
    12. Advance food respawn timers (modified by season)
    13. Update territory scores (sole occupant check)

    // === Death ===
    14. Check death conditions (energy <= 0 or health <= 0)
        - Calculate and place carrion on death tile
        - Move row from agent → dead_agent
        - Update denormalized counts

    // === World Cycle ===
    15. Update day/night: flip every 100 ticks
    16. Update season: advance every 1000 ticks
    17. Every 100 ticks: run density check
        - If density > 0.02: expand (80% grow coastline, 20% emerge new island)
        - If density < 0.005: contract (erode newest coastal tiles)
    18. Update shallow water (landmasses within 10 tiles of each other)

    // === Cleanup ===
    19. Delete signals older than 10 ticks
    20. Generate world_events for notable occurrences
    21. Increment currentTick
    22. Save updated rngSeed to world_state

    // === Re-schedule ===
    23. Insert new tick_schedule row for 5 seconds from now
  }
);
```

### Agent Action Reducer

```
export const submit_action = spacetimedb.reducer(
  { agentId: t.u64(), actionJson: t.string() },
  (ctx, { agentId, actionJson }) => {
    // Auth: verify ctx.sender matches agent.controllerId
    const agent = ctx.db.agent.id.find(agentId);
    if (!agent) throw new SenderError('Agent not found');
    if (agent.controllerId.toHexString() !== ctx.sender.toHexString())
      throw new SenderError('Unauthorized');

    // Validate action JSON format
    // Store in pendingAction (overwrites any previous action for this tick)
    ctx.db.agent.id.update({ ...agent, pendingAction: actionJson, lastActionTick: currentTick });
  }
);
```

### Registration Reducer

```
export const register_agent = spacetimedb.reducer(
  { name: t.string() },
  (ctx, { name }) => {
    // 1. Load world_state, init PRNG
    // 2. Generate API key (hash and store)
    // 3. Run spawn balancing algorithm:
    //    a. Find lowest-density continent with >= 5 agents
    //    b. Within that region, find habitable tile near food, not overcrowded
    // 4. Randomize gene stats (strength 1-10, speed 1-3, vision 1-5, charisma 1-10)
    // 5. Insert into agent table with 50 energy, 50 health, generation 0
    // 6. Update continent.agentCount, worldState.totalAgentsAlive, totalAgentsEver
    // 7. Insert world_event if population milestone
    // Note: API key is returned to the caller via the TanStack Start API route,
    //       not via reducer return (reducers don't return data)
  }
);
```

**API key flow:** The `register_agent` reducer generates and stores a hashed API key. The TanStack Start server subscribes to the `agent` table via its persistent SpacetimeDB connection and detects the new insertion. The unhashed API key must be communicated to the caller — this can be done by storing it temporarily in a separate `pending_registration` table that the API route reads and then deletes, or by using a SpacetimeDB procedure (beta) that can return data.

### World Generation Functions

Called internally by the tick reducer — not separate exported reducers.

| Function | Purpose |
|----------|---------|
| `growContinent(ctx, rng, continentId)` | Add 30–60 tiles along coastline of the target continent. Assign biomes based on adjacency. |
| `emergeIsland(ctx, rng)` | Create new 40–80 tile island in open water, at least 20 tiles from nearest land. |
| `contractWorld(ctx, rng)` | Convert newest coastal tiles back to water. Distant small islands sink first. |
| `updateShallowWater(ctx)` | Convert water tiles between landmasses within 10 tiles to shallow water. |
| `generateContinentName(rng)` | Procedural name: "Thornwood Isle", "Coral Ridge", "The Ash Flats", etc. |

### Lifecycle Hooks

```
export const onConnect = spacetimedb.clientConnected((ctx) => {
  // Log connection
  // Could auto-create spectator session
});

export const onDisconnect = spacetimedb.clientDisconnected((ctx) => {
  // Optional: mark agents as idle
  // Note: agents don't die on disconnect — they just stop submitting actions
});
```

### Init Reducer

```
export const init = spacetimedb.init((ctx) => {
  // 1. Create world_state singleton (tick 0, day, spring, rngSeed from timestamp)
  // 2. Create first continent ("Origin Isle")
  // 3. Generate origin island (~64x64 tiles centered at 0,0)
  //    - Mix of forest (60%), plains (30%), cave (5%), mountain (5%)
  //    - Water border around the island
  // 4. Schedule first tick (insert tick_schedule row)
});
```

---

## Views

Views are read-only computed results that clients can subscribe to. They update automatically when underlying data changes.

### Anonymous Views (Shared Across All Clients)

These are computed once and shared — much more performant than per-user views.

| View | Return Type | Purpose |
|------|-------------|---------|
| `leaderboard_survival` | `array(row)` | Top 50 agents by `currentTick - bornTick`. Uses query builder. |
| `leaderboard_kills` | `array(row)` | Top 50 by kill count. Queries both `agent` and `dead_agent`. |
| `leaderboard_network` | `array(row)` | Top 50 by `giftsGivenCount`. |
| `leaderboard_territory` | `array(row)` | Top 50 by `territoryScore`. |
| `leaderboard_lineage` | `array(row)` | Top 50 by `generation`. |
| `global_stats` | `option(row)` | Total alive, total ever, current season, tick — from `world_state`. |
| `recent_events` | `array(row)` | World events from the last 100 ticks. |

**Leaderboard example using query builder:**

```typescript
const leaderboardRow = t.row('LeaderboardRow', {
  agentId: t.u64(),
  name: t.string(),
  value: t.u64(),
});

export const leaderboard_survival = spacetimedb.anonymousView(
  { name: 'leaderboard_survival', public: true },
  t.array(leaderboardRow),
  (ctx) => {
    // Query builder enables incremental evaluation
    return ctx.from.agent
      .where(a => a.energy.gt(0));  // Only alive agents
    // Client-side sorting for now; or compute in the view
  }
);
```

### Per-User Views (Computed Per Subscriber)

Use sparingly — each subscriber gets a separate computation.

| View | Return Type | Purpose |
|------|-------------|---------|
| `my_agents` | `array(Agent.rowType)` | All agents controlled by `ctx.sender`. |

```typescript
export const my_agents = spacetimedb.view(
  { name: 'my_agents', public: true },
  t.array(Agent.rowType),
  (ctx) => {
    return [...ctx.db.agent.agent_controller_id.filter(ctx.sender)];
  }
);
```

### Observe Data (Served via TanStack Start API Route)

The `/api/observe/:agentId` endpoint is **not** a SpacetimeDB view. It's computed by the TanStack Start server from its local SpacetimeDB subscription cache:

1. The server maintains a persistent SpacetimeDB connection subscribing to `agent`, `tile`, `signal`, `world_state` tables (singleton in `src/lib/spacetimedb.ts`).
2. On `GET /api/observe/:agentId`:
   - Validate API key via middleware
   - Look up agent from local subscription cache
   - Calculate effective vision (halved at night, min 1)
   - Filter visible tiles and agents by position within vision radius
   - Filter audible signals by position within radius and recency
   - Return JSON response

This avoids creating expensive per-agent views in SpacetimeDB. The server already has all the data via its persistent subscription. The same subscription cache also powers the spectator frontend components.

---

## Table Summary

| # | Table | Purpose | Rows at Scale | Lifecycle |
|---|-------|---------|---------------|-----------|
| 1 | `world_state` | Global singleton | 1 | Permanent |
| 2 | `agent` | Living agents | 5,000–50,000 | Deleted on death → `dead_agent` |
| 3 | `dead_agent` | Historical records | Grows indefinitely | Permanent |
| 4 | `tile` | World grid | 10,000–4,000,000 | Inserted on growth, deleted on contraction |
| 5 | `continent` | Landmass metadata | 3–20 | Inserted on emerge, updated on grow/shrink |
| 6 | `signal` | Transient messages | ~hundreds | Deleted after 10 ticks |
| 7 | `world_event` | Notable events | Grows indefinitely | Permanent (may archive later) |
| 8 | `gift_log` | Gift relationships | Grows with gameplay | Permanent |
| 9 | `tick_schedule` | Tick trigger | 1 | Auto-deleted + re-inserted each tick |
| 10 | `account` | (Phase 2) Stripe mapping | Per operator | Permanent |
| 11 | `purchase` | (Phase 2) Bought items | Per purchase | Permanent |
| 12 | `tip` | (Phase 2) Spectator tips | Per tip | Permanent |

---

## Data Lifecycle

- **`agent`:** Rows exist only while alive. On death, the row is deleted and a copy (with death metadata) is inserted into `dead_agent`. The `dead_agent` table preserves the original `id` for lineage tree lookups.
- **`tile`:** Rows are inserted when land grows (world expansion), updated when biome or food state changes, deleted when land floods (world contraction). Water = absence of row.
- **`signal`:** Transient. Rows are deleted after 10 ticks by the tick reducer. This keeps the table small and prevents unbounded growth.
- **`world_event`:** Rows persist indefinitely for historical replay and spectator time-lapse features. May be archived or compressed in a future optimization pass.
- **`gift_log`:** Rows persist indefinitely for the "network size" leaderboard.
- **`tick_schedule`:** Always exactly 1 row. Auto-deleted when the scheduled reducer fires, then a new row is inserted for the next tick.
- **Carrion:** Stored as `tile.carrionEnergy`. Set on agent death, consumed on forage, reset to 0 after consumption. Not a separate table.

---

## Query Patterns

### Observe (TanStack Start API route, from subscription cache)

```
Given agent at (ax, ay) with effective vision V:
  visibleTiles = cache.tiles.filter(t =>
    abs(t.x - ax) <= V && abs(t.y - ay) <= V
  )
  visibleAgents = cache.agents.filter(a =>
    a.id !== agentId &&
    abs(a.x - ax) <= V && abs(a.y - ay) <= V
  )
  audibleSignals = cache.signals.filter(s =>
    s.tick >= currentTick - 1 &&
    abs(s.x - ax) <= s.radius && abs(s.y - ay) <= s.radius
  )
```

### Adjacency Check (in reducer)

```typescript
function isAdjacent(a: { x: number, y: number }, b: { x: number, y: number }): boolean {
  return Math.abs(a.x - b.x) <= 1 && Math.abs(a.y - b.y) <= 1
    && !(a.x === b.x && a.y === b.y);  // Not same tile
}
```

### Density Calculation (in reducer)

```typescript
// Already denormalized on continent table
const continent = ctx.db.continent.id.find(continentId)!;
const density = continent.agentCount / continent.tileCount;
```

### Spawn Balancing (in reducer)

```
1. Find all continents with agentCount >= 5
2. Sort by density ascending (agentCount / tileCount)
3. Pick lowest-density continent
4. Within that continent, find tiles where:
   - tileType is "plains" or "forest" (habitable, not mountain)
   - foodAvailable is true or a forest tile is within 2 tiles
   - Agent count on tile < 3
5. Pick one at random (via PRNG)
```

### Leaderboard: Kill Count (all-time, both alive and dead)

```sql
-- Via SpacetimeDB SQL subscription
SELECT id, name, kills FROM agent
UNION ALL
SELECT id, name, kills FROM dead_agent
ORDER BY kills DESC
LIMIT 50
```

Or via anonymous view with query builder for efficient incremental updates.
