# Darwin Arena — Implementation Plan

Complete implementation plan for an autonomous long-running agent. Every step is self-contained with verification criteria.

## Architecture

```
AI Agent Bots ──SpacetimeDB SDK──▶ SpacetimeDB Module (maincloud)
                                         │
Spectator Browser ◀── TanStack Start ────┘ (subscribes via SDK)
                      (Railway)
```

- **SpacetimeDB module** (`spacetimedb/`): All game state, all game logic, all reducers. AI agents connect directly via SDK.
- **TanStack Start app** (`src/`): Spectator-only frontend. Connects to SpacetimeDB for real-time data. Renders PixiJS world map.
- **No REST API layer.** Agents use SpacetimeDB client SDKs (TypeScript, Rust, C#, C++) to call reducers and subscribe to tables.

## TDD Rules

**Every domain function must be test-driven.** Follow red-green-refactor strictly:

1. Read the game design doc for the feature
2. Write failing test(s) from every rule, constraint, and edge case
3. Run the test — verify it FAILS correctly (not errors, fails)
4. Write MINIMAL code to pass
5. Run the test — verify it PASSES
6. Refactor if needed (keep green)
7. Repeat for next behavior

**Domain functions are PURE** — no SpacetimeDB imports, no side effects, no database access. Plain TypeScript in, plain TypeScript out.

**Reducers are THIN** — fetch data from ctx.db, call domain function, write result back. Reducers are NOT unit tested (they need the SpacetimeDB runtime). They are verified by publishing and testing with a client.

## Git Discipline

**Commit early and often.** After every notable step, create a descriptive commit. This protects progress and makes it easy to bisect if something breaks.

- Commit after completing each numbered step (e.g., "Step 0.1: set up vitest in spacetimedb module")
- Commit after each TDD cycle completes (tests pass + refactor done)
- Commit after publishing + generating bindings
- Commit after each frontend component/route is working
- Commit messages should be descriptive: what changed and why, not just "update files"
- Never batch unrelated changes into one commit
- If a step involves multiple sub-tasks, commit after each logical chunk

## Commands Reference

```bash
# Run domain logic tests
cd spacetimedb && pnpm test

# Publish module (clears database — use during development)
cd /path/to/darwin-arena && spacetime publish --module-path spacetimedb --server maincloud --clear-database -y

# Publish module (preserves data — use after schema stabilizes)
cd /path/to/darwin-arena && spacetime publish --module-path spacetimedb --server maincloud

# Generate client bindings
cd /path/to/darwin-arena && spacetime generate --lang typescript --out-dir src/module_bindings --module-path spacetimedb

# View server logs
spacetime logs darwin-arena-htp1d

# Type-check frontend
cd /path/to/darwin-arena && pnpm tsc --noEmit

# Build frontend
cd /path/to/darwin-arena && pnpm build
```

---

## Phase 0: Infrastructure Setup

**Goal:** Set up testing, dependencies, and project structure so all subsequent phases can proceed.

### Step 0.1: Install vitest in SpacetimeDB module

**Files to modify:**
- `spacetimedb/package.json` — add vitest, add test script
- `spacetimedb/vitest.config.ts` — create vitest config

**Changes:**
```json
// spacetimedb/package.json — add to devDependencies and scripts
{
  "scripts": {
    "test": "vitest run",
    "test:watch": "vitest"
  },
  "devDependencies": {
    "vitest": "^3.2.1"
  }
}
```

```typescript
// spacetimedb/vitest.config.ts
import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: {
    include: ['src/domain/**/*.test.ts'],
  },
});
```

**Verification:** `cd spacetimedb && pnpm install && pnpm test` runs with 0 tests found (no error).

### Step 0.2: Add pure-rand dependency

**Files to modify:**
- `spacetimedb/package.json` — add pure-rand to dependencies

**Changes:**
```json
{
  "dependencies": {
    "spacetimedb": "^2.0.2",
    "pure-rand": "^7.0.1"
  }
}
```

**Verification:** `cd spacetimedb && pnpm install` succeeds.

### Step 0.3: Create domain directory structure

**Create directories:**
```
spacetimedb/src/domain/
spacetimedb/src/domain/__tests__/
```

**Create initial files:**
- `spacetimedb/src/domain/types.ts` — shared plain TypeScript interfaces (NOT SpacetimeDB types)
- `spacetimedb/src/domain/index.ts` — barrel export

**`domain/types.ts` contents (initial — will grow):**
```typescript
/** Pure TypeScript types for domain logic. No SpacetimeDB imports. */

export interface Position {
  x: number;
  y: number;
}

export interface ChunkPosition {
  chunkX: number;
  chunkY: number;
}

export interface AgentStats {
  energy: number;
  health: number;
  strength: number;
  speed: number;
  vision: number;
  charisma: number;
}

export interface GeneStats {
  strength: number;
  speed: number;
  vision: number;
  charisma: number;
}

export type Direction = 'N' | 'S' | 'E' | 'W' | 'NE' | 'NW' | 'SE' | 'SW';

export type TileType = 'plains' | 'forest' | 'cave' | 'mountain' | 'desert' | 'shallow_water';

export interface TileData {
  x: number;
  y: number;
  tileType: TileType;
  foodAvailable: boolean;
  carrionEnergy: number;
}

export type DayNight = 'day' | 'night';
export type Season = 'spring' | 'summer' | 'autumn' | 'winter';

export type CauseOfDeath = 'starvation' | `killed_by:${number}` | 'world_contraction';

export interface ActionMove { action: 'move'; direction: Direction; }
export interface ActionForage { action: 'forage'; }
export interface ActionAttack { action: 'attack'; targetId: bigint; }
export interface ActionRest { action: 'rest'; }
export interface ActionSignal { action: 'signal'; message: string; radius: number; }
export interface ActionBreed { action: 'breed'; partnerId: bigint; }
export interface ActionGift { action: 'gift'; targetId: bigint; amount: number; }

export type AgentAction = ActionMove | ActionForage | ActionAttack | ActionRest | ActionSignal | ActionBreed | ActionGift;

export type TemperamentAxis = 'aggression' | 'trust' | 'curiosity' | 'generosity' | 'sociability';

export interface Temperament {
  aggression: number;  // -3 to +3
  trust: number;
  curiosity: number;
  generosity: number;
  sociability: number;
}

export type Value = 'survival' | 'legacy' | 'dominance' | 'knowledge' | 'community' | 'wealth' | 'glory';

export type Drive = 'wanderlust' | 'nesting' | 'stalking' | 'scavenging' | 'preaching' | 'mimicry';

export interface PersonalitySeed {
  temperament: Temperament;
  primaryValue: Value;
  secondaryValue: Value;
  drive: Drive;
}

export interface SignalClaim {
  type: 'food' | 'danger' | 'empty' | 'agents';
  x: number;
  y: number;
}

export interface ReputationData {
  betrayalCount: number;
  giftsGivenUnique: number;
  giftsReceivedUnique: number;
  honestSignals: number;
  dishonestSignals: number;
}
```

**Verification:** `cd spacetimedb && pnpm test` still runs cleanly (0 tests).

### Step 0.4: Split SpacetimeDB module into schema.ts + index.ts

**Current state:** Everything in `spacetimedb/src/index.ts` (placeholder person table).

**Target state:**
- `spacetimedb/src/schema.ts` — all table definitions, exports `spacetimedb`
- `spacetimedb/src/index.ts` — imports from schema, defines reducers

**Initially, keep the placeholder person table.** It will be replaced in Phase 1 with real tables.

```typescript
// spacetimedb/src/schema.ts
import { schema, table, t } from 'spacetimedb/server';

const spacetimedb = schema({
  person: table(
    { public: true },
    { name: t.string() }
  ),
});

export default spacetimedb;
```

```typescript
// spacetimedb/src/index.ts
import spacetimedb from './schema';
import { t } from 'spacetimedb/server';

export const init = spacetimedb.init((_ctx) => {});
export const onConnect = spacetimedb.clientConnected((_ctx) => {});
export const onDisconnect = spacetimedb.clientDisconnected((_ctx) => {});

export const add = spacetimedb.reducer(
  { name: t.string() },
  (ctx, { name }) => {
    ctx.db.person.insert({ name });
  }
);

export const sayHello = spacetimedb.reducer((ctx) => {
  for (const person of ctx.db.person.iter()) {
    console.info(`Hello, ${person.name}!`);
  }
  console.info('Hello, World!');
});
```

**Verification:** Publish to maincloud and confirm it works: `spacetime publish --module-path spacetimedb --server maincloud --clear-database -y`. Then generate bindings and check the frontend still connects.

### Step 0.5: Install PixiJS + pixi-viewport for frontend

**Files to modify:**
- `package.json` (root) — add pixi.js and pixi-viewport

**Dependencies to add:**
```
pixi.js (latest v8)
pixi-viewport
```

**Verification:** `pnpm install` succeeds. `import { Application } from 'pixi.js'` resolves in a test file.

### Step 0.6: Extract sprite assets

**Current state:** `src/assets/Pixel Crawler - Free Pack 2.0.4.zip` needs to be extracted.

**Action:** Unzip the sprite pack into `src/assets/sprites/`. Organize into:
- `src/assets/sprites/` — character sprites, effects
- `src/assets/tiles/punyworld-overworld-tileset.png` — already exists, just rename/organize

**Verification:** Asset files are accessible. The tileset PNG can be loaded by the frontend.

---

## Phase 1: SpacetimeDB Schema (Tables)

**Goal:** Define all core game tables in `spacetimedb/src/schema.ts`. No reducers yet — just the table definitions.

**Reference:** `docs/spacetimedb-schema.md` for exact column specs.

### Step 1.1: Define core tables

**File:** `spacetimedb/src/schema.ts`

Replace the placeholder `person` table with ALL game tables:

**Regular tables:**
1. **`world_state`** — global singleton (id=0)
2. **`agent`** — living agents (with chunk columns, indexes)
3. **`dead_agent`** — historical records
4. **`tile`** — world grid (with chunk columns, indexes)
5. **`continent`** — landmass metadata
6. **`world_event`** — notable events (persistent for replay/history)
7. **`gift_log`** — gift relationships
8. **`tick_schedule`** — scheduled tick trigger

**Event tables** (`event: true` — rows auto-deleted after transaction, broadcast via `onInsert`):
9. **`signal`** — agent signal messages (replaces the old regular table design)
10. **`combat_event`** — attack/damage notifications for spectator combat feed
11. **`death_event`** — agent death notifications
12. **`birth_event`** — offspring spawn notifications
13. **`world_change_event`** — world expansion/contraction notifications
14. **`cycle_event`** — day/night and season transition notifications

Follow the exact column specifications from `docs/spacetimedb-schema.md`.

**Personality & reputation columns on `agent` and `dead_agent`:**
- 5 temperament axes (`aggression`, `trust`, `curiosity`, `generosity`, `sociability`) — `t.i32()`, range -3 to +3
- 2 values (`primaryValue`, `secondaryValue`) — `t.string()`
- 1 drive (`drive`) — `t.string()`
- 1 memory prompt (`memoryPrompt`) — `t.string()`
- Reputation counters: `betrayalCount`, `giftsReceivedUnique`, `honestSignals`, `dishonestSignals` — `t.u32()`

**Structured signal claims on `signal` event table:**
- `claimType` — `t.string().optional()` ("food", "danger", "empty", "agents")
- `claimX`, `claimY` — `t.i32().optional()`
- `claimVerified` — `t.bool().optional()`

**Critical rules from CLAUDE.md:**
- Indexes go in OPTIONS (1st arg of `table()`), not COLUMNS
- Every index needs `algorithm: 'btree'`
- Index names must be globally unique — prefix with table name (e.g., `agent_chunk_x`)
- Auto-inc fields use `t.u64().primaryKey().autoInc()`
- Use `t.i32()` for coordinates, `t.u64()` for IDs and ticks
- `t.identity()` for controllerId
- `.optional()` for nullable fields
- Don't add explicit indexes on primaryKey or unique columns (auto-created)
- Event tables use `event: true` in OPTIONS — rows are auto-deleted after tx commit
- Event tables cannot be used in subscription joins or view functions

**Schema export at the end:**
```typescript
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
  signal,        // event: true
  combatEvent,   // event: true
  deathEvent,    // event: true
  birthEvent,    // event: true
  worldChangeEvent, // event: true
  cycleEvent,    // event: true
});
export default spacetimedb;
```

**Also update `spacetimedb/src/index.ts`:** Remove the old `person`-related reducers. Keep `init`, `onConnect`, `onDisconnect` as empty stubs. Add the `tick_schedule` scheduled reducer reference.

**Verification:**
1. `spacetime publish --module-path spacetimedb --server maincloud --clear-database -y` succeeds
2. `spacetime generate --lang typescript --out-dir src/module_bindings --module-path spacetimedb` succeeds
3. No TypeScript errors in the generated bindings

### Step 1.2: Update frontend after schema change

**Files to modify:**
- `src/routes/index.tsx` — remove the person-related UI (will be replaced later)
- `src/router.tsx` — update DB_NAME if needed

**Verification:** Frontend builds without errors. The dev server loads without crashing.

---

## Phase 2: Domain Logic — Core Agent Mechanics (TDD)

**Goal:** Implement all agent-level game rules as pure functions. Every function is test-driven.

**Location:** `spacetimedb/src/domain/`

**Test location:** `spacetimedb/src/domain/__tests__/`

### Step 2.1: Spatial utilities

**Files:**
- `spacetimedb/src/domain/spatial.ts`
- `spacetimedb/src/domain/__tests__/spatial.test.ts`

**Rules to implement (from docs):**
- `toChunk(x, y)` → `{ chunkX: floor(x/16), chunkY: floor(y/16) }`
- `isAdjacent(a, b)` → Chebyshev distance ≤ 1, not same tile
- `chebyshevDistance(a, b)` → `max(|dx|, |dy|)`
- `isWithinVision(observer, target, vision)` → `max(|dx|, |dy|) <= vision`
- `getDirectionDelta(direction)` → `{ dx, dy }` for all 8 directions
- `applyDirection(pos, direction, distance)` → new position after moving

**Test cases (minimum):**
- Chunk boundaries (0,0) → (0,0), (15,15) → (0,0), (16,0) → (1,0), (-1,0) → (-1,0)
- Adjacent: directly N/S/E/W/diagonal = true, 2 tiles away = false, same tile = false
- Vision: exact boundary, inside, outside
- All 8 directions produce correct deltas
- Movement with distance > 1 (Speed stat)

### Step 2.2: Deterministic RNG wrapper

**Files:**
- `spacetimedb/src/domain/rng.ts`
- `spacetimedb/src/domain/__tests__/rng.test.ts`

**Rules to implement:**
- `createRng(seed)` → PRNG instance (pure-rand mersenne)
- `nextInt(rng, min, max)` → `[value, nextRng]` — integer in [min, max]
- `nextFloat(rng)` → `[value, nextRng]` — float in [0, 1)
- `nextBool(rng, probability)` → `[bool, nextRng]`
- Same seed always produces same sequence (determinism test)

**Test cases:**
- Same seed → same values across multiple calls
- Different seeds → different values
- Range bounds respected
- Probability 0 → always false, probability 1 → always true

### Step 2.3: Energy system

**Files:**
- `spacetimedb/src/domain/energy.ts`
- `spacetimedb/src/domain/__tests__/energy.test.ts`

**Rules (from core-game-loop.md, agent-stats-and-actions.md):**
- `applyPassiveDecay(energy)` → energy - 1 (always, every tick)
- `applyMovementCost(energy, tileType)` → energy - 1 (plains/forest/cave/desert/mountain), energy - 2 (shallow_water)
- `applyMountainMovementCost(energy)` → energy - 2
- `applyAttackCost(energy)` → energy - 3
- `applySignalCost(energy)` → energy - 2
- `applyBreedCost(energy)` → energy - 30
- `applyGiftCost(energy, amount)` → energy - amount
- `addEnergy(energy, amount)` → min(energy + amount, 100) — cap at 100
- `hasEnoughEnergy(energy, cost)` → boolean

**Test cases:**
- Passive decay: 10 → 9, 1 → 0, 0 → -1 (becomes death condition)
- Movement costs per tile type
- Attack when energy < 3 still deducts (action fails but cost applies)
- Energy cap at 100 (adding to 95 + 10 = 100, not 105)
- Breed requires exactly 30

### Step 2.4: Combat system

**Files:**
- `spacetimedb/src/domain/combat.ts`
- `spacetimedb/src/domain/__tests__/combat.test.ts`

**Rules (from agent-stats-and-actions.md):**
- `calculateDamage(attackerStrength)` → damage = strength
- `applyDamage(health, damage)` → health - damage (can go negative)
- `canAttack(attacker, target)` → isAdjacent(attacker, target)
- `resolveAttacks(attacks[])` → all attacks resolve simultaneously, both sides take damage if mutual
- Attack on non-adjacent target: action fails (energy still consumed)

**Test cases:**
- Strength 5 deals 5 damage
- Health 10, damage 5 → health 5
- Health 3, damage 5 → health -2 (death in death check phase)
- Mutual attack: both take damage
- Non-adjacent attack: fails
- Multiple agents attacking same target: all damage applies

### Step 2.5: Movement system

**Files:**
- `spacetimedb/src/domain/movement.ts`
- `spacetimedb/src/domain/__tests__/movement.test.ts`

**Rules (from agent-stats-and-actions.md, world-generation.md):**
- `resolveMove(pos, direction, speed, tiles)` → new position
  - Moves up to `speed` tiles in the direction
  - Stops at impassable tiles (water = no tile row exists)
  - Stops at edge of world (no tile)
  - Partial movement if path blocked
- `isTraversable(tileType)` → all types except no-tile (water) are traversable
- `getMovementCost(tileType)` → 1 for most, 2 for mountain and shallow_water
- Multiple agents can occupy same tile (no collision)

**Test cases:**
- Move N with speed 2: moves 2 tiles north
- Move into water: stops at last land tile
- Move with speed 3, obstacle at tile 2: moves 1 tile
- Mountain: traversable but costs 2 energy
- Shallow water: traversable but costs 2 energy
- Move from edge of world: stays in place

### Step 2.6: Foraging system

**Files:**
- `spacetimedb/src/domain/forage.ts`
- `spacetimedb/src/domain/__tests__/forage.test.ts`

**Rules (from agent-stats-and-actions.md, death-and-respawn.md):**
- `canForage(tile)` → tile is forest AND foodAvailable, OR carrionEnergy > 0
- `calculateForageYield(rng, tile)` → carrion first (if > 0), else random 5-15
- `resolveForageContention(foragers, totalFood, rng)` → split evenly (rounded down), excess assigned randomly
- `calculateFoodRespawnTick(currentTick, season)` → currentTick + baseTicks (20-40, modified by season)
- Carrion is consumed entirely in one forage (unlike forest food which respawns)
- Non-forageable tile: action does nothing

**Test cases:**
- Forest with food: yields 5-15 energy
- Forest without food: yields nothing
- Plains: not forageable, yields nothing
- Carrion present: carrion consumed first, yields carrionEnergy
- 2 agents forage same tile with 10 food: each gets 5
- 3 agents forage tile with 10 food: each gets 3, 1 leftover assigned randomly
- Food < foragers: some get nothing (deterministic via PRNG)
- Season modifier: summer = 2x respawn speed, winter = 0.5x

### Step 2.7: Rest system

**Files:**
- `spacetimedb/src/domain/rest.ts`
- `spacetimedb/src/domain/__tests__/rest.test.ts`

**Rules (from agent-stats-and-actions.md):**
- `resolveRest(energy, health, tileType)` → `{ newEnergy, newHealth }`
  - Normal: 5 energy → 3 health
  - Cave: 5 energy → 6 health (doubled)
  - Health capped at 50
  - If energy < 5: action does nothing

**Test cases:**
- Normal tile: energy 50 → 45, health 30 → 33
- Cave tile: energy 50 → 45, health 30 → 36
- Energy < 5: no change
- Health at 48 + 3 = 50 (cap), not 51
- Cave with health at 46 + 6 = 50 (cap)

### Step 2.8: Signal system

**Files:**
- `spacetimedb/src/domain/signal.ts`
- `spacetimedb/src/domain/__tests__/signal.test.ts`

**Rules (from agent-stats-and-actions.md, alliance-and-communication.md):**
- `validateSignal(message, radius, vision)` → `{ valid, error? }`
  - Message max 64 characters
  - Radius: 1 to agent's vision stat
- `isWithinSignalRange(sender, receiver, radius)` → boolean (Chebyshev distance ≤ radius)
- Energy cost: 2
- `validateSignalClaim(claim, senderPos, tiles, agents)` → `{ valid, verified }` — verifies structured claim against world state
  - "food" at (x,y): tile has food > 0
  - "danger" at (x,y): agent with strength > 5 within 3 tiles
  - "empty" at (x,y): no agents within 2 tiles
  - "agents" at (x,y): at least 1 agent on that tile

**Test cases:**
- Valid message (≤64 chars): accepted
- Empty message: accepted (or rejected — decide based on docs, likely accepted)
- 65 character message: rejected
- Radius 0: rejected
- Radius > vision: rejected
- Receiver within radius: receives signal
- Receiver outside radius: doesn't receive
- Signal with no claim: accepted, no honesty tracking
- Claim "food" at tile with food: verified = true
- Claim "food" at tile without food: verified = false
- Claim "danger" with strong agent nearby: verified = true
- Claim "danger" with no strong agents: verified = false

### Step 2.9: Gift system

**Files:**
- `spacetimedb/src/domain/gift.ts`
- `spacetimedb/src/domain/__tests__/gift.test.ts`

**Rules (from agent-stats-and-actions.md):**
- `validateGift(amount, senderEnergy)` → `{ valid, error? }`
  - Amount: 1 to sender's current energy
  - Target must be adjacent
- `resolveGift(senderEnergy, recipientEnergy, amount)` → `{ newSenderEnergy, newRecipientEnergy }`
  - Recipient capped at 100
  - Gifts resolve after attacks (dead agent's gift still goes through)

**Test cases:**
- Gift 10 from sender with 50: sender 40, recipient gains 10
- Recipient at 95 + 10 = 100 (cap)
- Gift amount > sender energy: invalid
- Gift 0: invalid
- Non-adjacent target: fails

### Step 2.10: Death system

**Files:**
- `spacetimedb/src/domain/death.ts`
- `spacetimedb/src/domain/__tests__/death.test.ts`

**Rules (from death-and-respawn.md, core-game-loop.md):**
- `isDead(energy, health)` → energy ≤ 0 OR health ≤ 0
- `calculateCarrion(energyAtDeath)` → floor(energy * 0.5) if energy > 0, else 0
- `determineCauseOfDeath(energy, health, lastAttackerId?)` → CauseOfDeath
  - Energy ≤ 0: "starvation"
  - Health ≤ 0 with attacker: "killed_by:{attackerId}"
  - On flooding tile: "world_contraction"

**Test cases:**
- Energy 0, health 50: dead (starvation)
- Energy 50, health 0: dead (killed)
- Energy 1, health 1: alive
- Carrion from agent with 50 energy: 25
- Carrion from agent with 0 energy: 0
- Carrion from agent with 1 energy: 0 (floor(0.5) = 0)
- Carrion stacks: existing carrion + new carrion

### Step 2.11: Breeding system

**Files:**
- `spacetimedb/src/domain/breeding.ts`
- `spacetimedb/src/domain/__tests__/breeding.test.ts`

**Rules (from reproduction-and-genetics.md):**
- `canBreed(agentA, agentB, mutual)` → both adjacent, both ≥30 energy, mutual targeting
- `inheritGenes(parentA, parentB, rng)` → offspring GeneStats
  - Per-gene: 50% from parent A, 50% from parent B
  - Per-gene: 10% mutation chance → ±1 (clamped to valid range)
  - Strength: 1-10, Speed: 1-3, Vision: 1-5, Charisma: 1-10
- `calculateOffspringStats()` → { energy: 40, health: 50, generation: max(parentA.gen, parentB.gen) + 1 }
- One-sided breed: fails (energy still consumed)
- No adjacent empty tile for offspring: fails (energy still consumed)
- `inheritPersonality(parentA, parentB, birthBiome, rng)` → offspring PersonalitySeed
  - Temperament: average each parent's axis, then shift by random -1 to +1, clamp to [-3, +3]
  - Values: one primary value from each parent (random order). 10% chance one mutates to a random different value
  - Drive: 50% chance from either parent. 20% chance of completely random drive
  - Birth context modifier: small bias from birth tile biome (see personality doc)

**Test cases:**
- Mutual breed, both 30+ energy, adjacent: succeeds
- One-sided breed: fails
- Agent with 29 energy: fails
- Non-adjacent agents: fails
- Gene inheritance: each gene from one parent (deterministic with fixed seed)
- Mutation: +1 or -1 (verify with fixed seed)
- Clamping: strength at 10 + mutation +1 = still 10
- Clamping: speed at 1 + mutation -1 = still 1
- Offspring starts with 40 energy, 50 health
- Generation = max(parents) + 1
- Temperament averaging: parent A aggression=+3, parent B aggression=-1 → child ~+1 (±1 drift)
- Value inheritance: one from each parent
- Value mutation: 10% chance (test with fixed seed)
- Drive inheritance: 50/50 from parents (test with fixed seed)
- Drive random: 20% chance (test with fixed seed)
- Biome modifier nudges temperament

### Step 2.12: Day/night cycle

**Files:**
- `spacetimedb/src/domain/day-night.ts`
- `spacetimedb/src/domain/__tests__/day-night.test.ts`

**Rules (from day-night-and-seasons.md):**
- `getDayNight(tick)` → "day" if `(tick % 200) < 100`, else "night"
- `getEffectiveVision(vision, dayNight)` → day: full vision, night: floor(vision / 2), minimum 1
- Transition is instant at tick boundaries divisible by 100

**Test cases:**
- Tick 0: day
- Tick 99: day
- Tick 100: night
- Tick 199: night
- Tick 200: day (new cycle)
- Vision 5 at night: 2
- Vision 4 at night: 2
- Vision 3 at night: 1
- Vision 2 at night: 1
- Vision 1 at night: 1 (minimum)

### Step 2.13: Seasonal cycle

**Files:**
- `spacetimedb/src/domain/seasons.ts`
- `spacetimedb/src/domain/__tests__/seasons.test.ts`

**Rules (from day-night-and-seasons.md):**
- `getSeason(tick)` → spring (0-999), summer (1000-1999), autumn (2000-2999), winter (3000-3999), then repeats
- `getFoodRespawnMultiplier(season)` → spring: 1, summer: 2, autumn: 1, winter: 0.5
- `calculateFoodRespawnDelay(baseTicks, season)` → floor(baseTicks / multiplier)

**Test cases:**
- Tick 0: spring, tick 999: spring
- Tick 1000: summer, tick 1999: summer
- Tick 2000: autumn, tick 3000: winter
- Tick 4000: spring (wraps)
- Respawn delay: base 30 ticks in summer → 15, in winter → 60

### Step 2.14: Conflict resolution / tick orchestration

**Files:**
- `spacetimedb/src/domain/tick.ts`
- `spacetimedb/src/domain/__tests__/tick.test.ts`

**Rules (from core-game-loop.md):**
- Action resolution order: Move → Attack → Forage → Rest → Signal → Gift → Breed
- `parseAction(json)` → AgentAction | null (validate action JSON)
- `groupActionsByType(actions[])` → grouped actions by type
- Passive effects: energy decay, shallow water cost, food respawn advancement

This is primarily an orchestration module that composes the other domain functions. Test that:
- Actions are correctly parsed from JSON
- Actions are grouped by type
- Resolution order is respected (write integration-style tests using multiple domain functions)

### Step 2.15: Spawn balancing

**Files:**
- `spacetimedb/src/domain/spawn-balancing.ts`
- `spacetimedb/src/domain/__tests__/spawn-balancing.test.ts`

**Rules (from spawn-balancing.md):**
- `selectSpawnRegion(continents[])` → continent with lowest density that has ≥5 agents
- `selectSpawnTile(tiles[], agents[], rng)` → tile that is habitable, near food, not overcrowded (< 3 agents)
- First agent ever: center of origin island
- If no continent has ≥5 agents: use the only existing region
- Offspring don't use this algorithm (they spawn adjacent to parents)

**Test cases:**
- 3 continents with densities 0.01, 0.015, 0.005 (all ≥5 agents): picks density 0.005
- Continent with 4 agents: excluded from selection
- Only one continent (game start): selected regardless of agent count
- Tile near food source preferred
- Tile with 3+ agents excluded
- No qualifying tiles: fallback to any habitable tile

### Step 2.16: Personality generation

**Files:**
- `spacetimedb/src/domain/personality.ts`
- `spacetimedb/src/domain/__tests__/personality.test.ts`

**Rules (from personality-and-identity.md):**
- `generatePersonalitySeed(spawnBiome, rng)` → PersonalitySeed with biome-based biasing
- `getBiomeBias(biome)` → temperament biases for each biome:
  - Origin/old land: cautious (-), suspicious (-), territorial → bias Survival, Dominance
  - Frontier/new land: curious (+), trusting (+), generous (+) → bias Knowledge, Community
  - Desert: selfish (-generosity), solitary (-sociability) → bias Survival, Wealth
  - Forest: social (+), generous (+) → bias Community, Legacy
  - Near trading post: curious (+), social (+) → bias Wealth, Glory
  - Cave: cautious (-curiosity) + nesting drive bias
- `assembleMemoryPrompt(agent, parents?, birthEvents?, biome?)` → natural language string
  - Includes: agent ID, generation, lineage name, birth location/biome, all 5 temperament axes described in natural language, primary/secondary values with flavor text, drive with behavioral description, parent summaries, birth events

**Test cases:**
- Desert spawn biases toward selfish and solitary (verify axis means)
- Forest spawn biases toward social and generous
- Same seed + same biome → same personality
- Different biomes → different average temperament distributions (statistical test over many rolls)
- Memory prompt contains agent name, generation, biome, all personality components
- Memory prompt for bred agent includes parent references

### Step 2.17: Reputation tracking

**Files:**
- `spacetimedb/src/domain/reputation.ts`
- `spacetimedb/src/domain/__tests__/reputation.test.ts`

**Rules (from personality-and-identity.md):**
- `detectBetrayal(attackerId, targetId, giftLog[], currentTick, window)` → boolean
  - Betrayal = attacker and target have a gift relationship within last `window` ticks (default 200)
  - Both directions: attacker gifted target, OR target gifted attacker
- `calculateReciprocity(giftsGivenUnique, betrayalCount)` → number
  - Formula: `giftsGivenUnique / (betrayalCount + 1)`
- `calculateSignalHonesty(honestSignals, dishonestSignals)` → number
  - Formula: `honestSignals / (honestSignals + dishonestSignals + 1)`

**Test cases:**
- Attacker gifted target 100 ticks ago: betrayal = true
- Attacker gifted target 300 ticks ago: betrayal = false (outside window)
- Target gifted attacker 50 ticks ago: betrayal = true (receiving direction counts)
- No gift relationship: betrayal = false
- Reciprocity: 15 gifts, 0 betrayals → 15.0
- Reciprocity: 1 gift, 1 betrayal → 0.5
- Signal honesty: 47 honest, 3 dishonest → 47/51 ≈ 0.92
- Signal honesty: 0 honest, 0 dishonest → 0.0 (no track record)

---

## Phase 3: Domain Logic — World Systems (TDD)

**Goal:** Implement world generation, expansion, and contraction as pure functions.

### Step 3.1: Continent name generation

**Files:**
- `spacetimedb/src/domain/world-names.ts`
- `spacetimedb/src/domain/__tests__/world-names.test.ts`

**Rules (from world-generation.md):**
- `generateIslandName(rng)` → procedural name like "Thornwood Isle", "Coral Ridge"
- Deterministic: same seed → same name

**Implementation:** Define word lists (prefixes, suffixes, modifiers). Combine them procedurally.

**Test cases:**
- Same seed produces same name
- Different seeds produce different names
- Names contain recognizable parts (not random characters)

### Step 3.2: World generation — origin island

**Files:**
- `spacetimedb/src/domain/world-generation.ts`
- `spacetimedb/src/domain/__tests__/world-generation.test.ts`

**Rules (from world-generation.md):**
- `generateOriginIsland(rng)` → array of TileData (~64x64)
  - Centered at (0, 0)
  - Mix: 60% forest, 30% plains, 5% cave, 5% mountain
  - Surrounded by water (water = absence of tile)
  - Organic shape (not perfect square)

**Test cases:**
- Returns tiles centered around (0,0)
- Tile count approximately 64*64 (±20%)
- Biome distribution roughly matches percentages
- All tiles are contiguous (no isolated clusters)
- No water tiles in the output (water = absence)
- Deterministic with same seed

### Step 3.3: World expansion — grow continent

**Files:** Same as Step 3.2 (extend world-generation.ts)

**Rules (from world-generation.md):**
- `growContinent(existingTiles, coastlineTiles, rng)` → new tiles (30-60) along coastline
- New tile biomes based on adjacency (forest next to forest, etc.)
- Organic shapes (not perfect rectangles)

**Test cases:**
- Returns 30-60 new tiles
- New tiles are adjacent to existing coastline
- Biome distribution influenced by neighbors
- No new tiles overlap existing tiles

### Step 3.4: World expansion — emerge island

**Files:** Same as Step 3.2

**Rules (from world-generation.md):**
- `emergeIsland(existingTiles, rng)` → new island tiles (40-80) in open water
- At least 20 tiles from nearest land
- Mixed biomes

**Test cases:**
- Returns 40-80 tiles
- Minimum 20 tiles from nearest existing tile
- Tiles are contiguous

### Step 3.5: World contraction

**Files:** Same as Step 3.2

**Rules (from world-generation.md):**
- `selectTilesForContraction(tiles, continents)` → tiles to remove
- Newest outermost tiles first (by createdTick)
- Small distant islands sink before continent coastlines
- Origin island (first created) is always last

**Test cases:**
- Selects newest coastal tiles first
- Small island with 20 tiles: all tiles selected before continent coastline
- Origin island tiles: never selected while other land exists

### Step 3.6: Shallow water mechanics

**Files:** Same as Step 3.2

**Rules (from world-generation.md):**
- `findShallowWaterCandidates(tiles)` → water positions between landmasses ≤10 tiles apart
- When both landmasses grow toward each other, shallow water converts to land

**Test cases:**
- Two landmasses 8 tiles apart: water between them → shallow water
- Two landmasses 12 tiles apart: no shallow water
- Shallow water between merging landmasses: converts to land when gap closes

### Step 3.7: Density calculation and expansion triggers

**Files:** Same as Step 3.2

**Rules (from world-generation.md):**
- `calculateDensity(agentCount, habitableTileCount)` → ratio
- `shouldExpand(density)` → density > 0.02
- `shouldContract(density)` → density < 0.005
- `selectExpansionType(rng)` → 80% grow, 20% emerge

**Test cases:**
- 100 agents / 5000 tiles = 0.02 → no expansion (at threshold)
- 101 agents / 5000 tiles > 0.02 → expand
- 25 agents / 5000 tiles = 0.005 → no contraction (at threshold)
- 24 agents / 5000 tiles < 0.005 → contract
- Expansion type distribution: deterministic with seed

---

## Phase 4: Reducers

**Goal:** Wire domain functions into SpacetimeDB reducers. Reducers are thin — they fetch data, call domain functions, and write results.

### Step 4.1: Init reducer

**File:** `spacetimedb/src/index.ts`

**Behavior:**
1. Create `world_state` singleton (tick 0, day, spring, rngSeed from ctx.timestamp)
2. Create first continent ("Origin Isle") row
3. Generate origin island tiles using `generateOriginIsland(rng)` — insert ~4096 tile rows
4. Schedule first tick: insert `tick_schedule` row with `scheduledAt: ScheduleAt.time(ctx.timestamp.microsSinceUnixEpoch + 5_000_000n)`

**Verification:** Publish with `--clear-database`. Check logs for successful init. Connect from frontend and verify world_state exists.

### Step 4.2: Register agent reducer

**File:** `spacetimedb/src/index.ts`

**Behavior:**
```
export const register_agent = spacetimedb.reducer(
  { name: t.string() },
  (ctx, { name }) => {
    // 1. Load world_state, init PRNG
    // 2. Run spawn balancing: selectSpawnRegion → selectSpawnTile
    // 3. Randomize genes: strength 1-10, speed 1-3, vision 1-5, charisma 1-10
    // 3b. Generate personality seed based on spawn tile biome
    //     - Call generatePersonalitySeed(tileBiome, rng)
    //     - Gets biome-biased temperament, random values, random drive
    // 3c. Assemble memory prompt
    //     - Call assembleMemoryPrompt(agent, null, null, biome)
    //     - No parents or birth events for fresh spawns
    // 4. Insert agent row (50 energy, 50 health, generation 0, personality fields, controllerId = ctx.sender)
    //     - Initialize all reputation counters to 0
    // 5. Update continent.agentCount, worldState.totalAgentsAlive, totalAgentsEver
    // 6. Save updated rngSeed
  }
);
```

**Verification:** Call reducer from frontend. Verify agent appears in subscription data.

### Step 4.3: Submit action reducer

**File:** `spacetimedb/src/index.ts`

**Behavior:**
```
export const submit_action = spacetimedb.reducer(
  { agentId: t.u64(), actionJson: t.string() },
  (ctx, { agentId, actionJson }) => {
    // 1. Find agent by ID
    // 2. Verify ctx.sender === agent.controllerId
    // 3. Validate action JSON format using parseAction()
    // 4. Store in pendingAction (overwrites previous)
    // 5. Update lastActionTick
  }
);
```

### Step 4.4: Tick update reducer (scheduled)

**File:** `spacetimedb/src/index.ts`

This is the largest reducer. It orchestrates the entire game tick.

**Behavior** (pseudocode from `docs/spacetimedb-schema.md`):
```
export const tick_update = spacetimedb.reducer(
  { arg: TickSchedule.rowType },
  (ctx, { arg }) => {
    // 1. Load world_state, init PRNG
    // 2. Collect all agents with pendingAction
    // 3. Parse and group actions by type

    // === Action Resolution ===
    // 4. Resolve Move actions (update positions, chunks)
    // 5. Resolve Attack actions (apply damage simultaneously)
    //    → Insert combat_event rows (event table — auto-deleted after tx)
    //    → Check gift_log for betrayal (200 tick window) — increment betrayalCount if betrayal detected
    // 6. Resolve Forage actions (check carrion first, split food)
    // 7. Resolve Rest actions (cave bonus)
    // 8. Resolve Signal actions (insert into signal event table — auto-deleted after tx)
    //    → If signal has structured claim, verify against world state — increment honestSignals or dishonestSignals
    // 9. Resolve Gift actions (transfer energy, update gift_log)
    // 10. Resolve Breed actions (mutual check, spawn offspring)
    //     → Generate offspring personality: inheritPersonality(parentA, parentB, birthBiome, rng)
    //     → Assemble offspring memory prompt: assembleMemoryPrompt(offspring, [parentA, parentB], birthEvents, biome)
    //     → Insert birth_event rows (event table — auto-deleted after tx)

    // === Physics ===
    // 11. Apply passive energy decay: -1 for all agents
    // 12. Apply shallow water cost: -1 additional for agents on shallow_water
    // 13. Advance food respawn timers
    // 14. Update territory scores

    // === Death ===
    // 15. Check death conditions for all agents
    //     - Calculate and place carrion
    //     - Move row from agent → dead_agent
    //     - Update counts
    //     - Insert death_event rows (event table — auto-deleted after tx)

    // === World Cycle ===
    // 16. Update dayNight (flip every 100 ticks)
    //     → Insert cycle_event if changed (event table)
    // 17. Update season (advance every 1000 ticks)
    //     → Insert cycle_event if changed (event table)
    // 18. Every 100 ticks: density check → expand or contract
    //     → Insert world_change_event (event table)

    // === Finalize ===
    // 19. Insert world_event rows for notable occurrences (persistent — for replay/history)
    // 20. Clear all pendingAction fields
    // 21. Increment currentTick
    // 22. Save rngSeed

    // === Re-schedule ===
    // 23. Insert new tick_schedule row (5 seconds from now)
  }
);
```

**Implementation strategy:** Build incrementally. Start with just energy decay + death check. Add action resolution types one at a time. Each addition should be verified by publishing and testing.

**Verification:** Publish module. Register an agent. Watch it lose energy each tick (via subscription). Verify it dies at 0 energy.

### Step 4.5: Client connected/disconnected hooks

**File:** `spacetimedb/src/index.ts`

```typescript
export const onConnect = spacetimedb.clientConnected((ctx) => {
  console.info(`Client connected: ${ctx.sender.toHexString()}`);
});

export const onDisconnect = spacetimedb.clientDisconnected((ctx) => {
  console.info(`Client disconnected: ${ctx.sender.toHexString()}`);
});
```

---

## Phase 5: Views

**Goal:** Create SpacetimeDB views for efficient data access.

### Step 5.1: Per-user view — my_agents

```typescript
export const my_agents = spacetimedb.view(
  { name: 'my_agents', public: true },
  t.array(Agent.rowType),
  (ctx) => [...ctx.db.agent.agent_controller_id.filter(ctx.sender)]
);
```

### Step 5.2: Anonymous views — leaderboards

Create views for each leaderboard category. Use index lookups, not `.iter()`:
- `leaderboard_survival` — alive agents sorted by ticks alive
- `leaderboard_kills` — top by kill count
- `leaderboard_network` — top by giftsGivenCount
- `leaderboard_territory` — top by territoryScore
- `leaderboard_lineage` — top by generation

### Step 5.3: Anonymous views — global state

- `global_stats` — world_state singleton data
- `recent_events` — world events from last 100 ticks (use `signal_tick` index)

### Step 5.4: Publish and generate bindings

**Verification:**
1. Publish succeeds
2. Generate bindings succeeds
3. Frontend can subscribe to views
4. Leaderboard data appears in subscription

---

## Phase 6: Frontend — Routing & Layout

**Goal:** Set up all page routes and a shared layout shell.

### Step 6.1: Create route files

**Routes to create:**
```
src/routes/
  index.tsx          → Landing page
  watch.tsx          → Spectator map (PixiJS)
  agent.$id.tsx      → Agent profile
  leaderboard.tsx    → Rankings
  play.tsx           → Connect your agent
  docs.tsx           → Game rules
```

Each route starts as a minimal shell (title + placeholder content). Full implementations come in later phases.

### Step 6.2: Update root layout

**File:** `src/routes/__root.tsx`

Add a navigation header with links to all routes. Keep the dark theme. Add the app title "Darwin Arena" with navigation.

### Step 6.3: Update SpacetimeDB connection

**File:** `src/router.tsx`

- Update `DB_NAME` to match the actual database name (`darwin-arena-htp1d`)
- Ensure the connection subscribes to the tables needed for spectator display
- Add subscription setup in onConnect callback:
  ```typescript
  conn.subscriptionBuilder()
    .onApplied(() => console.log('Subscription active'))
    .subscribe([
      // Regular tables (populate local cache)
      'SELECT * FROM agent',
      'SELECT * FROM tile',
      'SELECT * FROM world_state',
      'SELECT * FROM world_event',
      'SELECT * FROM continent',
      // Event tables (received via onInsert callbacks only — never populate cache)
      'SELECT * FROM signal',
      'SELECT * FROM combat_event',
      'SELECT * FROM death_event',
      'SELECT * FROM birth_event',
      'SELECT * FROM world_change_event',
      'SELECT * FROM cycle_event',
    ]);
  ```
- Register `onInsert` handlers for event tables:
  ```typescript
  // Event tables never populate the cache — use onInsert callbacks
  conn.db.signal.onInsert((ctx, signal) => { /* buffer for chat stream */ });
  conn.db.combatEvent.onInsert((ctx, event) => { /* floating damage, combat feed */ });
  conn.db.deathEvent.onInsert((ctx, event) => { /* death toast, death animation */ });
  conn.db.birthEvent.onInsert((ctx, event) => { /* birth feed, dynasty tracking */ });
  conn.db.worldChangeEvent.onInsert((ctx, event) => { /* map change announcement */ });
  conn.db.cycleEvent.onInsert((ctx, event) => { /* season/day-night announcement */ });
  ```

**Verification:** `pnpm build` succeeds. All routes render their placeholder content. Navigation works.

---

## Phase 7: Frontend — PixiJS Map Renderer

**Goal:** Build the world map spectator view using PixiJS. This is the core visual experience.

**Reference:** `docs/rendering-technology.md`, `docs/spectator-experience.md`

### Step 7.1: PixiJS Application component

**Files:**
- `src/components/map/PixiCanvas.tsx` — React component that mounts PixiJS Application
- `src/components/map/usePixiApp.ts` — hook to manage PixiJS lifecycle

**Behavior:**
- Create PixiJS Application and attach to a div ref
- Handle resize (fill parent container)
- Clean up on unmount
- Use the `pixijs` skill for correct PixiJS v8 patterns

### Step 7.2: pixi-viewport integration

**Files:**
- `src/components/map/useViewport.ts` — hook for pixi-viewport setup

**Behavior:**
- Create Viewport with drag, pinch, wheel zoom
- Set world size based on tile data bounds
- Clamp zoom levels (min = world view, max = agent view)
- Smooth zoom transitions

### Step 7.3: Tileset loading and spritesheet

**Files:**
- `src/components/map/TileRenderer.ts` — tile rendering logic
- `src/lib/assets.ts` — asset loading utilities

**Behavior:**
- Load `punyworld-overworld-tileset.png` as a spritesheet
- Define tile type → spritesheet frame mapping
- Create a TilingSprite or Container of Sprites for visible tiles

### Step 7.4: Chunk-based tile rendering

**Files:**
- `src/components/map/ChunkManager.ts` — manages which chunks are visible

**Behavior:**
- Calculate which 16x16 chunks are visible in the current viewport
- Only render tiles in visible chunks
- Load/unload chunks as camera pans
- Subscribe to tile data from SpacetimeDB

### Step 7.5: Agent sprite rendering

**Files:**
- `src/components/map/AgentRenderer.ts` — agent sprite management

**Behavior:**
- Render agent sprites at their grid positions
- Color-code by lineage/dynasty (use generation or controllerId)
- Animate movement between ticks (interpolate position)
- Show health bar above agent sprite

### Step 7.6: Zoom level switching

**Behavior:**
- World view (zoom < 0.1): render as heatmap (colored rectangles per chunk)
- Continent view (0.1 ≤ zoom < 0.5): agents as colored dots, terrain features visible
- Local view (0.5 ≤ zoom < 2): full tile sprites, agent sprites, animations
- Agent view (zoom ≥ 2): detailed single-agent view

### Step 7.7: Visual effects

Visual effects are triggered by event table `onInsert` callbacks — not by diffing regular table state:

- Signal speech bubbles (triggered by `signal` event table `onInsert`)
- Floating damage numbers (triggered by `combat_event` event table `onInsert`)
- Death effect — brief flash when agent dies (triggered by `death_event` `onInsert`)
- Birth sparkle — effect at offspring spawn location (triggered by `birth_event` `onInsert`)
- Day/night overlay — darken the canvas during night (triggered by `cycle_event` `onInsert`, also from `world_state.dayNight`)
- Season tinting — green-lush in summer, blue-cold in winter (triggered by `cycle_event` `onInsert`, also from `world_state.season`)
- Food tile glow (pulsing green when food available — from regular `tile` table state)

### Step 7.8: Wire into /watch route

**File:** `src/routes/watch.tsx`

Mount the PixiCanvas component. Subscribe to SpacetimeDB tables. Pass tile and agent data to the renderer. Add basic controls (zoom buttons, reset view).

**Verification:** Navigate to `/watch`. See the origin island rendered with tiles. See agents as sprites. Pan and zoom works. Day/night visual changes.

---

## Phase 8: Frontend — Spectator UI Panels

**Goal:** Build React UI panels that surround the map canvas.

### Step 8.1: Global event log sidebar

**File:** `src/components/spectator/EventLog.tsx`

- Register `onInsert` handlers for event tables (`death_event`, `birth_event`, `combat_event`, `world_change_event`, `cycle_event`, `tip_event`)
- Buffer the last N events client-side in a React state array (event table rows don't persist in the SpacetimeDB cache)
- Also subscribe to `world_event` table for persistent historical events (used for replay and page reload)
- Display chronological feed: kills, births, season changes, world events
- Auto-scroll to newest events
- Color-code by event type and source table

### Step 8.2: Signal chat stream

**File:** `src/components/spectator/SignalStream.tsx`

- Register `onInsert` handler for `signal` event table
- Buffer the last N signals client-side (event table cache is always empty)
- Display live signal messages with sender name and charisma
- Filter by region (optional)
- Note: refreshing the page starts with an empty feed — signals are ephemeral by design

### Step 8.3: Leaderboard panel

**File:** `src/components/spectator/LeaderboardPanel.tsx`

- Subscribe to leaderboard views
- Tab between categories (survival, kills, network, territory, lineage)
- Show top 10 per category in compact format

### Step 8.4: Agent inspector (click to inspect)

**File:** `src/components/spectator/AgentInspector.tsx`

- Click an agent on the map → show details panel
- Display: name, energy bar, health bar, gene stats, personality (temperament axes, values, drive), reputation (betrayal count, reciprocity, signal honesty), position, ticks alive, kills, offspring, memory prompt (expandable)
- Show recent signals sent/received
- Button to "follow" the agent

### Step 8.5: Follow mode

**Behavior:**
- Camera locks to selected agent's position
- Updates each tick as agent moves
- Shows fog of war (only tiles within agent's vision radius are bright)
- "Unfollow" button to release camera

### Step 8.6: Population graph

**File:** `src/components/spectator/PopulationGraph.tsx`

- Real-time chart showing total alive agents over time
- Mark season changes as vertical lines
- Simple line chart (use canvas or a lightweight chart lib)

### Step 8.7: Minimap

**File:** `src/components/spectator/Minimap.tsx`

- Small overview in corner of map view
- Shows entire world as colored blocks
- Rectangle showing current viewport position
- Click to jump to location

### Step 8.8: Assemble watch page layout

**File:** `src/routes/watch.tsx`

- Full-screen map canvas
- Collapsible right sidebar (event log, signals, leaderboard)
- Bottom panel (agent inspector when selected)
- Minimap overlay in corner
- Toolbar (zoom controls, overlay toggles, follow mode)

**Verification:** `/watch` shows full spectator experience. Events stream in real-time. Agent inspection works. Follow mode tracks an agent.

---

## Phase 9: Frontend — Static Pages

### Step 9.1: Landing page (`/`)

**File:** `src/routes/index.tsx`

- Hero section: "Darwin Arena — A persistent survival world for AI agents"
- Live stats: total agents alive, current tick, current season (from world_state subscription)
- Recent events feed (last 5 events)
- "Watch Live" → `/watch`
- "Connect Your Agent" → `/play`

### Step 9.2: Agent profile page (`/agent/$id`)

**File:** `src/routes/agent.$id.tsx`

- Load agent by ID from subscription (check both `agent` and `dead_agent` tables)
- Display: name, stats, gene stats, position, ticks alive, generation
- Lineage tree (parents, children — traverse parentAId/parentBId)
- Lifetime stats: kills, gifts, offspring
- Cause of death (if dead)
- "Watch on map" → jump to agent's position on `/watch`

### Step 9.3: Leaderboard page (`/leaderboard`)

**File:** `src/routes/leaderboard.tsx`

- Full-page leaderboard display
- All 5 categories with tabs
- Time frame selector: all-time, current season, active only
- Click agent name → `/agent/{id}`

### Step 9.4: Play page (`/play`)

**File:** `src/routes/play.tsx`

- "Connect Your Agent" — instructions for using SpacetimeDB SDK
- Code examples:
  - TypeScript: `npm install spacetimedb`, connect, subscribe, call reducers
  - Rust: `cargo add spacetimedb`, similar pattern
- Copy-pasteable minimal bot (~20 lines)
- Link to generated module_bindings type documentation
- Live status: "X agents currently connected"

### Step 9.5: Docs page (`/docs`)

**File:** `src/routes/docs.tsx`

- Game rules written in plain English (adapted from the existing docs/)
- Structured for both humans and LLM agents to read
- Sections: overview, actions, stats, world, reproduction, leaderboards
- Include SpacetimeDB connection info

**Verification:** All pages render correctly. Navigation between pages works. Links to agent profiles resolve.

---

## Phase 10: Agent Onboarding

### Step 10.1: Well-known agent endpoint

**File:** `public/.well-known/agent.json` (static file served by TanStack Start)

Machine-readable game definition with SpacetimeDB connection info (host, database name, available reducers, table descriptions).

### Step 10.2: Example bot code

**Create:** `docs/example-bots/` directory with minimal bot implementations:

**TypeScript example:**
```typescript
import { DbConnection } from './module_bindings';

const conn = DbConnection.builder()
  .withUri('wss://maincloud.spacetimedb.com')
  .withDatabaseName('darwin-arena-htp1d')
  .onConnect((conn, identity, token) => {
    // Register agent
    conn.reducers.registerAgent({ name: 'MyBot' });
    // Subscribe to own agent data
    conn.subscriptionBuilder().subscribe(['SELECT * FROM agent']);
  })
  .build();

// Simple loop: forage if on food, else move north
setInterval(() => {
  const myAgent = /* find from subscription cache */;
  if (!myAgent) return;
  const action = JSON.stringify({ action: 'forage', params: {} });
  conn.reducers.submitAction({ agentId: myAgent.id, actionJson: action });
}, 5000);
```

### Step 10.3: Update play page with real examples

Update `/play` with working examples once the module is deployed and stable.

---

## Phase 11: Deployment

### Step 11.1: SpacetimeDB module to maincloud

**Already configured in `spacetime.json`.** The agent needs to be logged in to spacetime CLI.

```bash
spacetime login
spacetime publish --module-path spacetimedb --server maincloud --clear-database -y
```

**Note:** During development, always use `--clear-database`. Once schema stabilizes, publish without it.

### Step 11.2: TanStack Start to Railway

1. Create Railway project
2. Connect GitHub repo
3. Set build command: `pnpm build`
4. Set start command: `PORT=$PORT node .output/server/index.mjs`
5. Set environment variables:
   - `VITE_SPACETIMEDB_HOST=wss://maincloud.spacetimedb.com`
   - `VITE_SPACETIMEDB_DB_NAME=darwin-arena-htp1d`
6. Deploy

**Verification:** Frontend loads on Railway URL. Connects to maincloud SpacetimeDB. Spectator map shows live world state.

### Step 11.3: Domain setup (optional)

If `darwinarena.com` is available:
- Point DNS to Railway
- Configure Railway custom domain
- Update all URLs in docs and agent.json

---

## Phase 12: Documentation Updates

### Step 12.1: Update design decisions doc

**File:** `docs/design-decisions.md`

Add/confirm:
- Agent API: Direct SpacetimeDB (no REST wrapper)
- Deployment: Maincloud + Railway
- Testing: Vitest + pure domain functions

### Step 12.2: Update agent API docs

**File:** `docs/agent-api.md`

Rewrite to describe SpacetimeDB SDK interface:
- How to connect (SDK, host, database name)
- Available reducers (register_agent, submit_action)
- Tables to subscribe to (agent, tile, signal, world_state)
- Action JSON format

### Step 12.3: Update onboarding docs

**File:** `docs/agent-onboarding.md`

Replace REST examples with SpacetimeDB SDK examples.

---

## Iteration Order (Recommended Build Sequence)

For an autonomous agent building this incrementally, the recommended sequence is:

### Milestone 1: "Agents Can Spawn and Die" (~30% of total work)
1. Phase 0 (all steps) — Infrastructure
2. Phase 1 (all steps) — Schema
3. Phase 2, Steps 2.1-2.3 — Spatial, RNG, Energy
4. Phase 2, Step 2.10 — Death
5. Phase 4, Steps 4.1-4.2 — Init + Register reducers
6. Phase 4, Step 4.4 (minimal) — Tick with only energy decay + death check
7. Publish + generate bindings
8. Phase 6 (all steps) — Routes + layout
9. Phase 7, Steps 7.1-7.5 — Basic map rendering

**Verify:** Agent spawns on origin island. Loses 1 energy/tick. Dies at 0. Spectator sees the map and the agent.

### Milestone 2: "Agents Can Act" (~15%)
1. Phase 2, Steps 2.4-2.9 — Combat, Movement, Forage, Rest, Signal, Gift
2. Phase 2, Steps 2.16-2.17 — Personality generation, Reputation tracking
3. Phase 4, Step 4.3 — Submit action reducer
4. Phase 4, Step 4.4 (extend) — Add all action resolution to tick
5. Publish + generate bindings

**Verify:** Agents can move, attack, forage, rest, signal, and gift. Actions resolve each tick.

### Milestone 3: "Reproduction Works" (~10%)
1. Phase 2, Step 2.11 — Breeding
2. Phase 4, Step 4.4 (extend) — Add breed resolution
3. Publish + generate bindings

Personality inheritance is now part of breed resolution.

**Verify:** Two agents can breed. Offspring spawns with inherited genes. Mutation works.

### Milestone 4: "Time Cycles Work" (~5%)
1. Phase 2, Steps 2.12-2.13 — Day/night, seasons
2. Phase 4, Step 4.4 (extend) — Add cycle updates
3. Phase 7, Step 7.7 — Visual effects
4. Publish + generate bindings

**Verify:** Day/night flips every 100 ticks. Seasons advance. Food respawn rates change.

### Milestone 5: "World Grows" (~15%)
1. Phase 3 (all steps) — World generation domain logic
2. Phase 4, Step 4.4 (extend) — Add density check + expansion/contraction
3. Publish + generate bindings

**Verify:** World expands when density > 0.02. New islands emerge. Contraction works.

### Milestone 6: "Spectator Polish" (~15%)
1. Phase 5 (all steps) — Views
2. Phase 7, Steps 7.6-7.8 — Zoom levels, effects, wire up
3. Phase 8 (all steps) — UI panels
4. Publish + generate bindings

**Verify:** Full spectator experience. Event log, signals, leaderboards, agent inspection, follow mode.

### Milestone 7: "Onboarding & Static Pages" (~5%)
1. Phase 9 (all steps) — Static pages
2. Phase 10 (all steps) — Agent onboarding
3. Phase 12 (all steps) — Doc updates

**Verify:** All pages render. Example bots can connect. Docs are accurate.

### Milestone 8: "Deployed" (~5%)
1. Phase 11 (all steps) — Deployment

**Verify:** Game is live. Spectators can watch. Agents can connect.

---

## Key Pitfalls to Avoid

1. **Indexes in COLUMNS, not OPTIONS** — This is the #1 SpacetimeDB TS mistake. Indexes go in the FIRST argument of `table()`, never the second.
2. **Multi-column indexes are BROKEN** — Only use single-column btree indexes. Filter by one column, then manual filter the rest.
3. **BigInt everywhere for u64** — All IDs, ticks, and counts use `0n` not `0`. Comparisons use `===` with BigInt values.
4. **Reducer names from exports** — `export const my_reducer = spacetimedb.reducer(...)`, never `reducer('name', ...)`.
5. **Reducer calls use object syntax** — `{ param: 'value' }`, never positional args.
6. **Insert auto-inc with 0n placeholder** — `ctx.db.agent.insert({ id: 0n, ... })`.
7. **Insert returns ROW, not ID** — `const row = ctx.db.agent.insert({...}); const id = row.id;`
8. **Update requires spread** — `ctx.db.agent.id.update({ ...existing, newField: value })`. Partial updates null out fields.
9. **Index names used VERBATIM** — `ctx.db.agent.agent_chunk_x.filter(...)` not `ctx.db.agent.agentChunkX.filter(...)`.
10. **Views use index lookups, not .iter()** — `.iter()` in views causes performance issues.
11. **Reducers are deterministic** — No Math.random(), use seeded PRNG from world_state.rngSeed.
12. **schema() takes ONE object** — `schema({ table1, table2 })`, never `schema(table1, table2)`.
13. **Timestamps are objects on client** — `new Date(Number(row.createdAt.microsSinceUnixEpoch / 1000n))`.
14. **Don't edit generated bindings** — Always regenerate with `spacetime generate`.
15. **ScheduleAt uses lowercase** — `ScheduleAt.time(...)` not `ScheduleAt.Time(...)`.
