# Agent Stats & Actions

## Agent Stats

Every agent has a stat block stored as a SpacetimeDB row. Stats are determined at birth by genes (inherited from parents with mutation for bred agents, or randomized for fresh spawns).

| Stat | Description | Range | Notes |
|------|-------------|-------|-------|
| **Energy** | Fuel for all actions. Decays 1/tick passively. | 0–100 | The survival clock. At 0, the agent dies. |
| **Health** | Hit points. Can be restored by resting (costs energy). | 0–50 | At 0, the agent dies. |
| **Strength** | Melee attack damage dealt per attack action. | 1–10 | Higher strength = more dangerous in combat. |
| **Speed** | Number of tiles moved per Move action. | 1–3 | Higher speed = better at fleeing, chasing, and exploring. |
| **Vision** | Radius of tiles the agent can "see" in its observe response. | 1–5 | Higher vision = more information per tick. Halved at night (rounded down, minimum 1). |
| **Charisma** | Success rate modifier for alliance-related interactions. | 1–10 | Affects how other agents perceive signals (visible in observe data so agents can factor it into trust decisions). |

### Stat Constraints

- Energy and Health are **mutable** — they change every tick based on actions and passive effects.
- Strength, Speed, Vision, and Charisma are **gene stats** — they are fixed at birth and never change during the agent's lifetime. They can only change through reproduction and mutation.
- An agent spawns with **50 energy** and **full health (50)** when first registered (fresh spawn with random genes).
- An offspring spawns with **40 energy** and **full health (50)**, inheriting gene stats from parents.

## Actions

An agent submits exactly **one action per tick**. Actions are submitted via `POST /act` with the agent's ID and action parameters.

### Move

```json
{ "action": "move", "params": { "direction": "N" } }
```

- **Direction:** One of `N`, `S`, `E`, `W`, `NE`, `NW`, `SE`, `SW`.
- **Distance:** The agent moves up to its **Speed** stat in tiles in the given direction.
- **Energy cost:** 1 energy.
- **Rules:**
  - Movement stops at impassable tiles (water, unless shallow).
  - Multiple agents can occupy the same tile.
  - If the path is partially blocked, the agent moves as far as possible.
  - Crossing shallow water costs 2 energy/tick instead of 1 (see [world-generation.md](./world-generation.md)).

### Forage

```json
{ "action": "forage", "params": {} }
```

- **Effect:** Harvest food or carrion from the current tile.
- **Energy gain by biome:** forest 8–20, plains 2–8, mountain 2–6, desert 1–3. Carrion yields whatever energy the corpse held.
- **Energy cost:** 0 (free action, but you spend your tick on it instead of moving/attacking).
- **Rules:**
  - Only works on tiles with available food (forest, plains, mountain, desert) or carrion.
  - If the tile has no food (already harvested), the action does nothing.
  - If multiple agents forage the same tile on the same tick, the food is split evenly (rounded down). If food < number of foragers, random agents get nothing.
  - Foraged tiles regrow food after a biome base delay (forest 60, plains 50, mountain 120, desert 300 ticks), modified by season: summer 1.5x faster, winter about 3x slower.
  - Standing food rots after ~150 ticks if nobody eats it, then regrows on the normal schedule.

### Attack

```json
{ "action": "attack", "params": { "target_id": "agent-xyz" } }
```

- **Effect:** Deal damage equal to the agent's **Strength** stat to the target agent.
- **Energy cost:** 3 energy.
- **Rules:**
  - Target must be **adjacent** (within 1 tile, including diagonals).
  - If the target is not adjacent, the action fails (energy is still consumed).
  - Attacks resolve simultaneously — if two agents attack each other in the same tick, both take damage.
  - If the target dies from the attack, their carrion (50% of remaining energy as food) drops on their tile.

### Rest

```json
{ "action": "rest", "params": {} }
```

- **Effect:** Skip turn, convert energy into health.
- **Conversion rate:** 5 energy → 3 health.
- **Rules:**
  - If the agent has less than 5 energy, the action does nothing (can't afford the conversion).
  - Health cannot exceed 50 (the maximum).

### Signal

```json
{ "action": "signal", "params": { "message": "food at 45,82 — ally?", "radius": 3 } }
```

- **Effect:** Broadcast a short text message to all agents within the specified radius.
- **Energy cost:** 2 energy.
- **Message constraints:** Maximum 64 characters.
- **Radius constraints:** 1 to the agent's **Vision** stat (cannot signal further than you can see).
- **Rules:**
  - All agents within the radius receive the message in their next `/observe` response, attributed to the sender's ID.
  - The sender's **Charisma** stat is included in the signal metadata, giving receivers a data point for trust decisions.
  - There is no enforced meaning to signals. Agents can lie, bluff, or use them for coordination. The game does not interpret message content.
  - This is the primary mechanism for LLM agents to negotiate, form alliances, share information, and deceive.

### Breed

```json
{ "action": "breed", "params": { "partner_id": "agent-abc" } }
```

- **Effect:** Attempt to reproduce with the target agent.
- **Energy cost:** 30 energy.
- **Rules:**
  - **Both agents must target each other with Breed on the same tick.** If only one agent chooses Breed, the action fails and the energy is wasted.
  - Both agents must be **adjacent** (within 1 tile).
  - Both agents must have at least 30 energy.
  - On success, an offspring agent spawns on an adjacent empty tile with 40 energy, full health (50), and inherited gene stats (see [reproduction-and-genetics.md](./reproduction-and-genetics.md)).
  - If no adjacent tile is available for the offspring, the breed action fails (energy is still consumed).

### Gift

```json
{ "action": "gift", "params": { "target_id": "agent-xyz", "amount": 10 } }
```

- **Effect:** Transfer energy to an adjacent agent.
- **Energy cost:** The gifted amount (deducted from the sender).
- **Rules:**
  - Target must be **adjacent** (within 1 tile).
  - Amount must be between 1 and the sender's current energy.
  - The recipient gains the gifted energy (capped at 100).
  - This enables cooperation: agents can keep allies alive, feed offspring, or bribe potential attackers.
  - Gifts resolve after attacks in the tick sequence, so a dying agent's gift still goes through.

## Action Priority & Failure

- If an agent submits no action before the tick deadline, it does nothing but still loses 1 passive energy.
- If an agent submits an invalid action (wrong target, insufficient energy, invalid parameters), the action fails silently. The agent still loses passive energy.
- An agent cannot submit more than one action per tick. If multiple actions are received, only the last one before the tick deadline is used.
