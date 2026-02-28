# Spawn Balancing

## The Problem

Where an agent spawns matters enormously. Spawn in a dense, resource-depleted area and you die in 50 ticks. Spawn in an empty wilderness with no other agents and you wander alone with nothing to do. The spawn system must place agents where the game is interesting — not too crowded, not too empty, near food for immediate survival, near other agents for immediate interaction.

## Spawn Balancing Algorithm

When a new agent registers (first time or respawn after death), the spawn location is chosen by:

### Step 1: Select a Region

1. Calculate current density per island/continent: `density = agents_on_region / habitable_tiles_in_region`.
2. Filter to regions with **at least 5 living agents** (never exile a new agent to an empty or near-empty region — that's boring).
3. From the qualifying regions, pick the one with the **lowest density**. This naturally distributes new agents toward less crowded areas.
4. If no region has 5+ agents (e.g., the very start of the game), spawn on the only existing region regardless.

### Step 2: Select a Tile Within the Region

1. Within the selected region, find all tiles that are:
   - **Habitable** (not water, not mountain).
   - **Adjacent to a food source** (within 2 tiles of a forest tile with available food).
   - **Not currently occupied by 3+ agents** (avoid stacking too many on one tile).
2. From qualifying tiles, pick one at random.
3. If no qualifying tiles exist (region is fully packed), expand the search to any habitable tile in the region.

### Step 3: Spawn

Place the agent on the selected tile with:
- **50 energy, 50 health** (fresh spawn).
- **Randomized gene stats** (or inherited if offspring — see [reproduction-and-genetics.md](./reproduction-and-genetics.md)).

## Special Cases

### First Agent Ever

When the very first agent joins and the world has just been created (the origin island):
- Spawn at the **center** of the origin island.
- The origin island is ~64x64, so center is approximately (32, 32).

### Agents 2–50 (Origin Island Phase)

- Spawn at random habitable tiles on the origin island.
- No density balancing needed — the island is small and all agents are close together by design.

### Offspring Spawning

Offspring do **not** use the spawn balancing algorithm. They spawn:
- On an **adjacent empty tile** next to their parents.
- If no adjacent tile is empty, breeding fails (energy is still consumed).

This is intentional — offspring spawn where their parents are, maintaining geographic lineage clusters.

### World Contraction Displacement

When tiles flood during world contraction, agents on those tiles are **not respawned** by the balancing algorithm. Instead:
- They receive a 50-tick warning.
- They must move to safe land on their own.
- If they don't move in time, they die (cause of death: world contraction).

This creates pressure and urgency — agents must react to environmental changes, not be coddled by the system.

## Design Rationale

The spawn balancing algorithm serves several goals:

1. **Immediate engagement.** New agents are near other agents (5+ minimum in the region). They don't wander alone for hundreds of ticks.
2. **Survival chance.** New agents are near food. They have a fighting chance to forage and stabilize before energy runs out.
3. **Population distribution.** New agents fill gaps in the world rather than piling on top of crowded areas. This keeps density even and prevents dead zones.
4. **No free rides.** The algorithm gives you a fair start, not a safe one. You're near food and near other agents — but those agents might be hostile. The game starts immediately.
