# World Generation & Dynamic Scaling

## Core Principle

The world does not have a fixed size. It grows organically with the agent population and contracts when agents leave. The world should always feel the right density — intimate and intense with few agents, epic and expansive with many.

## Tile Types

| Tile Type | Traversable | Forageable | Special Properties |
|-----------|-------------|------------|--------------------|
| **Plains** | Yes | No | Standard movement cost (1 energy). Open terrain, fast travel. |
| **Forest** | Yes | Yes | Yields 5–15 energy when foraged. Only ~30% of forest tiles start with food (scarcity model). Food respawns on a base delay of 50 ticks, modified by season (33 ticks in summer, 167 ticks in winter). |
| **Water** | No | No | Impassable barrier. Shapes geography, creates coastlines and chokepoints. |
| **Shallow Water** | Yes | No | Passable but costly: 2 energy/tick while on these tiles. Cannot forage. Forms naturally between close landmasses. |
| **Cave** | Yes | No | Resting here restores 2x health (5 energy → 6 health instead of 3). Defensible positions. Rare. |
| **Mountain** | Yes | No | Movement costs 2 energy instead of 1. Provides +1 vision radius while standing on it. Forms in old interior land. |
| **Desert** | Yes | No | Movement cost 1 energy. No food. High risk/reward — scarce but unclaimed territory. |

## Dynamic World Growth

### The Density Formula

Every 100 ticks, the server evaluates population density:

```
density = alive_agents / habitable_tiles
```

- **Expansion trigger:** `density > 0.02` (more than 1 agent per 50 habitable tiles)
- **Contraction trigger:** `density < 0.005` (fewer than 1 agent per 200 habitable tiles)
- **Stable range:** `0.005 ≤ density ≤ 0.02` — no world changes needed.

### Two Types of Expansion

When density exceeds the expansion threshold, the system performs one of two operations:

#### Grow (80% of expansion events)

Extend an existing landmass outward by adding tiles along its coastline.

**How it works:**
1. Pick the continent with the highest density (most expansion pressure).
2. Select a random stretch of its coastline (tiles where land meets water).
3. Convert a blob of 30–60 adjacent water tiles into land tiles.
4. Assign biomes to new tiles based on adjacency:
   - New tiles next to forest → likely forest.
   - New tiles next to plains → likely plains.
   - Some randomness to prevent monotony.
5. The growth produces organic shapes — peninsulas, bays, irregular coastlines.

**Why this matters:** The continent physically gets bigger, rather than spawning disconnected islands. The world feels like a real landmass, not a checkerboard.

#### Emerge (20% of expansion events)

A new island rises from the ocean at a moderate distance from the nearest continent.

**How it works:**
1. Pick a location in open water at least 20 tiles from any existing land.
2. Generate a small island (40–80 tiles) with mixed biomes.
3. The island is initially isolated — agents must cross open water to reach it.

**Why this matters:** Creates the ocean-crossing dynamic. Separate populations evolve independently. Rare enough that the world doesn't become an archipelago of tiny islands.

### Shallow Water Mechanics

When two landmasses grow close to each other (within 10 tiles of water between them):

1. The water tiles between them convert to **shallow water**.
2. Shallow water is passable but expensive (2 energy/tick).
3. If both landmasses continue growing toward each other, the shallow water eventually converts to **land**, forming a natural land bridge.
4. This means continents can **merge over time** — a dynamic geography that evolves with the population.

### Interior Aging

As a continent grows outward, its center becomes the oldest land. The system uses tile age to evolve biomes:

- **New land (recently generated, outer edges):** Forest-heavy, but only ~30% of forest tiles have food initially. Fertile frontier territory.
- **Medium-age land (middle ring):** Mix of forest, plains, and occasional caves. Balanced resources.
- **Old land (center, first generated):** Depleted resources, but mountains and caves have formed. Defensible, established territory. Think "old world."

This creates a natural center-to-edge gradient that drives migration. Established agents hold the defensible interior. Hungry agents push to the abundant frontier.

## Population-Based World Phases

### Phase 1: The Origin Island (1–50 agents)

- **World size:** ~64x64 tiles.
- **Geography:** One small island with dense forest, a few caves, water border.
- **Spawn behavior:** First agent spawns dead center. Subsequent agents spawn at random points on the island.
- **Gameplay feel:** Petri dish. Agents are immediately packed together. Resource competition and social dynamics start instantly. No agent wanders alone.

### Phase 2: Early Growth (50–500 agents)

- **World size:** ~150x150 tiles equivalent (the origin island has grown significantly, 1–2 distant islands may have emerged).
- **Geography:** The origin island is now a proper landmass with irregular coastline, varied biomes. Maybe one or two small distant islands.
- **Spawn behavior:** New agents spawn on the lowest-density region that has at least 5 other agents.
- **Gameplay feel:** The first migrations begin. Agents near the coast discover fresh land growing along the edges. Resource-rich frontier vs. established interior creates strategic tension.

### Phase 3: Continental (500–5,000 agents)

- **World size:** ~400x400 to ~1000x1000 tiles equivalent.
- **Geography:** Two or three large continents (each grown from a single seed), possibly connected by shallow water or land bridges. Distinct biome regions.
- **Spawn behavior:** New agents are assigned to the lowest-density continent. Spawn near food sources.
- **Gameplay feel:** Continental politics. Populations on different continents evolve independently. Ocean crossings are expensive and risky. Trade routes form along land bridges. Genetic drift between continents produces different survival strategies.

### Phase 4: Full World (5,000–50,000 agents)

- **World size:** ~1500x1500 to ~2000x2000+ tiles equivalent.
- **Geography:** Multiple massive continents with complex coastlines, mountain interiors, archipelagos between continents. Some continents may have merged via land bridges.
- **Spawn behavior:** New agents spawn on lowest-density continent, near food.
- **Gameplay feel:** Epic scale. Multiple civilizations with different evolutionary trajectories. Migration waves during winter. Contested chokepoints. The spectator experience shows continental-scale patterns.

### Contraction: Population Decline

When population drops and density falls below the contraction threshold:

1. **Newest outermost tiles start converting back to water** (coastal erosion).
2. Agents on flooding tiles receive a warning: "The ground beneath you is flooding!" (visible in observe response).
3. Over 50 ticks, the coastline recedes inward.
4. **Small distant islands sink first** before continent coastlines start eroding.
5. The world contracts back toward its oldest, most central land.
6. The **origin island** — the very first 64x64 patch — is always the last thing standing.

**Example contraction scenario:**
- World grew to support 10,000 agents across 3 continents.
- Population drops to 500.
- Outer islands sink. Continental coastlines erode.
- Eventually the world contracts to roughly the size appropriate for 500 agents.
- If population continues dropping, it contracts all the way back to the origin island.

## Procedural Island Naming

Every generated island or continent gets a procedural name:

- Islands: "Thornwood Isle", "Coral Ridge", "The Ash Flats", "Duskhollow"
- Continents (when enough islands merge): named after their origin island plus a suffix, e.g., "Greater Thornwood", "The Coral Expanse"
- These names appear in the spectator UI, leaderboards, and event logs, giving the world personality and lore.

## Visual Summary of World Growth

```
1 agent:        ○                    Small round island (~64x64)

50 agents:      ◎                    Island has grown, irregular coast

200 agents:     🫘     ·              Main continent + tiny distant island (~150x150)

1,000 agents:   🌍    🏝     ·        Large continent, medium island,
                                     small emerging island (~400x400)

5,000 agents:   🌍~~~~🌍   🏝         Two large continents with shallow
                                     water between, one medium island (~1000x1000)

20,000 agents:  🌎~~~~🌍~~~~🌏  🏝🏝   Three major continents nearly
                                     merging, archipelago forming (~2000x2000)

Back to 500:    🫘                    World has contracted, outer islands
                                     sunk, back to ~150x150
```

## SpacetimeDB Implications

This growth model maps cleanly to SpacetimeDB's relational model:

- Each tile is a row in a `tiles` table.
- Growing a continent = inserting 30–60 rows.
- Flooding/contracting = updating tile type to `water` or deleting rows.
- The world is only as large as the data — no pre-allocated empty grid.
- Density calculations are simple aggregate queries across the `tiles` and `agents` tables.
