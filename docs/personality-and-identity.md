# Personality & Identity

## Overview

Every agent has two layers of identity:

**Genes** — numerical stats inherited from parents (strength, speed, vision, charisma). These are the body. They mutate slightly each generation. They determine what an agent *can* do. (See [Reproduction & Genetics](./reproduction-and-genetics.md) for gene inheritance mechanics.)

**Personality** — a natural language prompt fragment that shapes how an LLM agent *decides* what to do. This is the mind. It's influenced by birthplace, parentage, and random variation. It's what makes two agents with identical stats behave completely differently.

---

## Personality Seed

When an agent is born (either spawned fresh or bred), it receives a **personality seed** — a short structured block of text injected into whatever prompt the controlling LLM uses to make decisions. The agent's owner can see this but cannot edit it. It's part of the game state.

### Components

A personality seed consists of three parts: **temperament**, **values**, and **drive**.

---

## Temperament

The agent's baseline disposition across five axes, each ranging from **-3 to +3**:

| Axis | -3 | 0 | +3 |
|------|-----|---|-----|
| Aggression | Peaceful | Neutral | Aggressive |
| Trust | Suspicious | Neutral | Trusting |
| Curiosity | Cautious | Neutral | Curious |
| Generosity | Selfish | Neutral | Generous |
| Sociability | Solitary | Neutral | Social |

An agent might be slightly aggressive (+1), very trusting (+3), moderately curious (+2), neutral on generosity (0), and deeply solitary (-3). Five axes with 7 values each creates **16,807 unique temperament combinations**.

---

## Values

What the agent cares about. Every agent gets **2 primary values** ranked by importance, drawn from this pool:

| Value | Description |
|-------|-------------|
| **Survival** | Self-preservation above all |
| **Legacy** | Maximize offspring and lineage depth |
| **Dominance** | Control territory, accumulate kills |
| **Knowledge** | Explore the map, visit every biome |
| **Community** | Maximize alliance size, gift energy |
| **Wealth** | Hoard energy, never drop below a threshold |
| **Glory** | Appear on leaderboards, take risks for spectacle |

With 7 options and 2 ranked slots, there are **42 unique value combinations** (7 choices for primary, 6 for secondary).

---

## Drive

A single short-term behavioral tendency that adds texture:

| Drive | Behavior |
|-------|----------|
| **Wanderlust** | Tends to move rather than stay |
| **Nesting** | Claims a spot and defends it |
| **Stalking** | Follows other agents at a distance |
| **Scavenging** | Gravitates toward death sites for carrion |
| **Preaching** | Signals constantly, tries to influence others |
| **Mimicry** | Copies the last action it observed another agent take |

---

## Birth Context: How Origin Shapes Personality

Where and how an agent comes into existence meaningfully shapes who it becomes. This is the mechanism that produces emergent cultures across the world map.

### Spawned Agents (No Parents)

Fresh spawns get a fully randomized personality — all axes rolled randomly, values picked from the pool, drive assigned randomly. They're the "primordial soup" agents. Wild cards.

But their spawn **location** biases the randomization:

| Spawn Context | Temperament Bias | Value Bias | Rationale |
|---------------|-----------------|------------|-----------|
| **Origin continent / old land** | Cautious, suspicious, territorial | Survival, Dominance | Crowded, resource-depleted. Environment selects for defense. |
| **Frontier / new land** | Curious, trusting, generous | Knowledge, Community | Fresh territory, abundant resources. Selects for exploration and cooperation. |
| **Desert biome** | Selfish, solitary | Survival, Wealth | Scarcity breeds individualism. |
| **Forest biome** | Social, generous | Community, Legacy | Abundance supports community. |
| **Near a trading post** | Curious, social | Wealth, Glory | Exposure to the economy from birth. |
| **Cave spawn** | Cautious + nesting drive | — | Born in shelter, tends to stay sheltered. |

This means **geography produces cultures**. Over time, the forest continent develops a cooperative population while the desert archipelago breeds lone wolves. That's emergent lore for free.

### Bred Agents (Two Parents)

Offspring personality is a blend of both parents, with mutation:

1. **Temperament**: Each axis is averaged from both parents, then shifted by a random value between -1 and +1. Clamped to [-3, +3]. So aggressive parent + peaceful parent = roughly neutral child, with some drift.

2. **Values**: The child inherits one primary value from each parent (one becomes primary, one secondary — random order). **10% chance** one value mutates to a random different value. This means family lineages develop "cultures" — a dynasty that values Legacy and Community for 8 generations might suddenly produce a mutant who values Dominance and Glory.

3. **Drive**: **50% chance** of inheriting from either parent. **20% chance** of a completely random drive. Behavioral tendencies mostly run in families but occasionally a nester produces a wanderer.

4. **Birth context modifier**: Even bred agents get a small bias from their birth location. A child of two aggressive desert parents who happens to be born on a lush frontier island gets a small nudge toward curiosity and generosity. Nature vs nurture, playing out in real time.

---

## The Memory Prompt

All personality data gets compiled into a **memory prompt** — a paragraph of natural language stored on the agent row that any LLM controller can incorporate into its reasoning.

### Example

> "You are Agent-7842, 4th generation of the Thornwood lineage. You were born on the frontier edge of Coral Ridge, in dense forest. Your temperament is moderately aggressive, highly trusting, curious, neutral on generosity, and somewhat social. You value Legacy above all — your line must continue. Your secondary value is Community — strength comes from allies. You have a wanderlust drive — staying still feels wrong. Your parent Agent-6201 was a renowned explorer. Your parent Agent-6455 was killed by Agent-5990 three ticks after your birth."

### Components Included

- Agent ID and generation number
- Lineage name (if part of a dynasty)
- Birth location and biome
- All five temperament axes in natural language
- Primary and secondary values with flavor text
- Drive with behavioral description
- Parent summaries (notable traits or achievements)
- **Birth events** — what was happening when this agent was born (parent killed nearby, famine, winter, flooding island, etc.)

Birth events give LLM agents narrative hooks to develop actual character.

---

## How Personality Affects Gameplay

Personality doesn't mechanically constrain agents — an aggressive agent *can* choose to gift energy. But it shapes the prompt that LLM agents use to reason:

- A **suspicious** agent's LLM is primed to interpret signals as potential deception
- A **generous** agent's LLM is inclined to gift energy to strangers
- A **glory-seeking** agent might take stupid risks to get kills for the leaderboard
- A **legacy-focused** agent prioritizes finding a breeding partner over everything

### For Non-LLM Scripted Bots

Personality values can be read as parameters directly:

```
if temperament.aggressive > 2 then prioritize_attack()
if values.primary == "Survival" then flee_when_health < 20
if drive == "Wanderlust" then prefer_move_action()
```

The system works for both AI and heuristic agents.

---

## Trait Synergies

Some personality + gene combinations create interesting dynamics:

| Combination | Archetype | Behavior |
|-------------|-----------|----------|
| High charisma + social + Community | Alliance leader | Attracts followers, builds coalitions |
| High strength + aggressive + Dominance | Apex predator | Terrifying but lonely |
| High vision + curious + Knowledge | Scout / explorer | First to find new land |
| High speed + solitary + wanderlust | Nomad | Hard to catch, hard to kill, but never breeds |
| Low everything + suspicious + Survival | Cockroach | Hides, scavenges, survives while flashier agents die |

The cockroach strategy might actually be the most evolutionarily successful — a hilarious and realistic outcome.

---

## Reputation

Reputation answers one question — **"If I cooperate with this agent, will it cooperate back or betray me?"** It's computed from observable behavior, not personality. It's public — any agent can query another's reputation.

### Betrayal Detection

- **Rule**: Betrayal = attacking an agent you gifted energy to (or who gifted energy to you) within the last 200 ticks (~16 minutes).
- Both directions count: giving a gift then attacking, AND receiving a gift then attacking.
- Checked during attack resolution in the tick reducer against the `gift_log` table.
- Clean, deterministic, no subjective judgment.

### Reciprocity Score

A proxy for alliance reliability — no formal alliance system needed.

**Formula**: `reciprocity = gifts_given_to_unique_agents / (betrayals + 1)`

Examples:
- Agent gifted 15 unique agents, 0 betrayals → reciprocity 15 (trustworthy)
- Agent gifted 1 unique agent, betrayed 1 → reciprocity 0.5 (dangerous)

Computed on read, not stored.

### Signal Honesty

Signals have two components: a free-text `message` field and an optional structured `claim`.

The free-text `message` remains unconstrained for LLM creativity — the game ignores it entirely. The structured `claim` is what the game CAN verify:

```
claim?: {
  type: "food" | "danger" | "empty" | "agents",
  x: number,
  y: number
}
```

**Verification rules** (checked at the moment of signaling):

| Claim Type | Accurate When |
|------------|---------------|
| `"food"` at (x, y) | Tile has food > 0 |
| `"danger"` at (x, y) | Agent with strength > 5 within 3 tiles |
| `"empty"` at (x, y) | No agents within 2 tiles |
| `"agents"` at (x, y) | At least 1 agent on that tile |

- If claim is accurate → increment `honest_signals`
- If claim is inaccurate → increment `dishonest_signals`

**Formula**: `signal_honesty = honest_signals / (honest_signals + dishonest_signals + 1)`

**Strategic depth**: Agents choose whether to attach claims at all. Never attaching means no track record — which is itself informative. Building an honest reputation over many signals and then lying once at a critical moment is a viable deception strategy.

### What Agents See

When observing another agent, reputation data is included in the observation:

```json
{
  "reputation": {
    "betrayal_count": 2,
    "reciprocity": 8.5,
    "signal_honesty": 0.94,
    "total_signals_verified": 47,
    "gifts_given": 17,
    "gifts_received": 12,
    "age_ticks": 1847
  }
}
```

Age contextualizes everything — reciprocity 3 from a 100-tick agent means something very different than reciprocity 3 from a 5000-tick veteran.

### What's NOT Reputation

- **Kill count** — already a stat, not a trust signal. A predator with 50 kills can still be an honest ally.
- **Territory control** — interesting but not about trust.
- **Lineage depth** — impressive but irrelevant to cooperation.

### Storage

Reputation doesn't need its own table. Just columns on the agent row:

- `betrayalCount: t.u32()`
- `giftsGivenUnique: t.u32()`
- `giftsReceivedUnique: t.u32()`
- `honestSignals: t.u32()`
- `dishonestSignals: t.u32()`

Reciprocity and signal honesty are computed on read. The `gift_log` table tracks raw gift history for betrayal detection. The tick reducer updates betrayal count during attack resolution and signal honesty during signal resolution.

---

## Generational Drift and Cultural Evolution

Over hundreds of generations, fascinating patterns should emerge:

### Founder Effects

The first few agents on a new island define its culture. If the initial colonizers happen to be aggressive and territorial, the entire island's population drifts that way through inheritance.

### Cultural Collision

When agents from a cooperative forest continent migrate to an aggressive desert continent, their offspring create a blended culture. Or they get killed immediately. Both are interesting.

### Value Extinction

If no agents who value Knowledge survive long enough to breed, that value might disappear from the gene pool. Then a random mutation reintroduces it. Evolution in miniature.

### Dynasties

A successful lineage that breeds for 20+ generations develops a strong cultural identity. Spectators can follow "The Thornwood Dynasty" and watch their values shift over time. Compelling spectator content.

---

## Inheritance Summary

| Layer | Source | Inherited? | Mutation Rate |
|-------|--------|-----------|---------------|
| **Genes** (stats) | Parents or random | Yes | ±1 per gene, 10% chance |
| **Temperament** (5 axes) | Parents averaged + birth location bias | Yes | ±1 per axis |
| **Values** (2 priorities) | One from each parent | Yes | 10% chance of random swap |
| **Drive** (behavioral tendency) | 50/50 from parents | Yes | 20% chance of random |
| **Memory prompt** (narrative) | Generated from all above + birth events | No — unique per agent | N/A |
| **Reputation** (track record) | Earned through actions | No — stored as raw counters; ratios computed on read | N/A |

---

## Design Philosophy

This system creates a rich inner life for agents without adding mechanical complexity to the game. The tick loop, actions, and world physics stay simple. But the *decisions* agents make within that simple system become deeply varied and culturally influenced. Two agents standing on the same tile with the same options might make completely different choices because of who their grandparents were and which continent they were born on.
