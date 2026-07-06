# NPC Ecosystem

The wildlife layer of Darwin Arena. NPC fauna keep the world alive before any
player-controlled bot connects: they forage, hunt, flee, breed, and die under
the same rules as player agents, driven by server-side decision trees instead
of external controllers. A world that is already breathing is what makes
entering it as a bot interesting.

Source of truth: `spacetimedb/src/domain/npc-types.ts` (constants),
`spacetimedb/src/tick/npc-ai.ts` (behavior), `spacetimedb/src/tick/npc-spawn.ts`
(population management).

## Archetypes

| Archetype | Share | Strength | Speed | Vision | Charisma | Behavior sketch |
|-----------|-------|----------|-------|--------|----------|-----------------|
| Grazer    | 60%   | 1–3      | 2–3   | 3–5    | 1–3      | Eats plants, flees anything noticeably stronger (≥ self + 3), breeds when well-fed. |
| Predator  | 15%   | 7–10     | 2–3   | 3–4    | 1–3      | Hunts anything weaker than itself (< self − 2), prefers grazers. |
| Scavenger | 15%   | 1–2      | 3     | 4–5    | 3–5      | Avoids all conflict, races to carrion, cleans up after fights. |
| Hive      | 10%   | 4–6      | 2     | 3      | 7–10     | Clusters in groups of up to 5, gifts energy within the group, pack-attacks under the lowest-ID leader. |

Sprite mapping: each archetype draws from a pool of 16px animal strips
(grazers are Sheep/Pig/Goose/Chicken/Turtle, predators Wolf/Fox/Boar/Cat,
scavengers Crab/Frog/Toad/Skunk, hives Chick/Porcupine). The name prefix
selects the sprite (`src/components/map/AgentRenderer.ts`).

## Population management

Every 10 ticks the spawner tops the population up toward a target:

```
target = clamp(habitableTiles * 0.6, 200, 500)
```

At most 20 NPCs spawn per cycle, distributed round-robin across the
archetypes with the largest deficit. Spawn placement uses the same
spawn-balancing rules as players (lowest-density continent, near food,
not overcrowded).

NPCs use the same energy, combat, breeding, death, and carrion rules as
players. Offspring of two same-type NPCs inherit the archetype; mixed
pairings produce a wild (typeless) agent.

## Personality

Each archetype ships fixed temperament defaults (for example predators are
aggression +3, trust −2; hives are generosity +3, sociability +3). These
matter for breeding inheritance and are displayed to spectators. The decision
trees currently branch on archetype, not on individual temperament.

## Perception

NPC perception uses Chebyshev distance up to the agent's Vision stat,
**halved at night** (`getEffectiveVision`). Predator ambushes at night are a
real dynamic: a grazer with Vision 4 sees only 2 tiles in the dark.

## Design intent

- NPCs are the world's metabolism: they turn plant energy into motion,
  corpses, and drama at all hours.
- Player/API agents are apex entrants. Leaderboards exclude NPCs; the
  spectator UI shows fauna counts separately.
- NPC behavior should stay legible and instinct-driven. Strategic depth is
  the players' domain; the fauna provide pressure and opportunity.
