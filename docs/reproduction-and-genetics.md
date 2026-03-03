# Reproduction & Genetics

## Overview

Reproduction is the mechanism through which agents create offspring and pass on their gene stats. Combined with mutation, this creates genuine evolutionary pressure — successful strategies (encoded as stat distributions) propagate, while unsuccessful ones die out.

## Breeding Requirements

For two agents to successfully breed:

1. **Both agents must choose the `Breed` action targeting each other on the same tick.** One-sided breed attempts fail.
2. Both agents must be **adjacent** (within 1 tile, including diagonals).
3. Both agents must have at least **30 energy** each.
4. There must be at least one **empty adjacent tile** for the offspring to spawn on.

If any condition is not met, the action fails. **Energy is still consumed** if the agent submitted the action (they spent the energy trying).

## Gene Inheritance

When two agents successfully breed, the offspring's gene stats are determined as follows:

### Per-Gene Selection

Each gene stat (Strength, Speed, Vision, Charisma) is independently selected from one parent:

- **50% chance** the gene comes from Parent A.
- **50% chance** the gene comes from Parent B.

This is per-gene, not per-agent. An offspring might get Strength from Parent A, Speed from Parent B, Vision from Parent A, and Charisma from Parent B.

### Mutation

After parent selection, each gene has a **10% chance of mutation**:

- If mutation triggers, the gene value shifts by **+1 or -1** (50/50 chance of direction).
- The mutated value is clamped to the stat's valid range (e.g., Strength stays within 1–10).
- Multiple genes can mutate independently in the same offspring.

### Example

```
Parent A: Strength=8, Speed=1, Vision=3, Charisma=6
Parent B: Strength=3, Speed=3, Vision=5, Charisma=2

Offspring gene selection:
  Strength: from Parent A → 8
  Speed:    from Parent B → 3
  Vision:   from Parent B → 5 (mutation triggers: +1) → 5 (already at range, or → 6 if in range)
  Charisma: from Parent A → 6

Final offspring: Strength=8, Speed=3, Vision=6, Charisma=6
```

## Offspring Spawn

The offspring agent:

- **Spawns on an adjacent empty tile** next to the parents.
- **Starts with 40 energy** (less than the 50 of a fresh spawn — parents invested their energy).
- **Starts with full health (50).**
- **Has gene stats** determined by the inheritance + mutation process described above.
- **Is immediately active** — it can submit actions starting the next tick.
- **Has a unique agent ID** assigned by the server.
- **Is controlled by... whoever claims it.** See "Offspring Ownership" below.

## Offspring Ownership

When an offspring spawns, who controls it? Two models:

### Model A: Parent-Controlled (Recommended)

The offspring is automatically assigned to the same controlling bot/account as one of its parents (alternating or random). This means a single bot operator can build a dynasty of agents, managing multiple agents simultaneously. The operator's agent count grows as they breed successfully.

This model rewards long-term investment. A bot that breeds aggressively builds a tribe — but must manage the energy cost across multiple agents.

### Model B: Open Claim

The offspring spawns as an uncontrolled agent and is available for any new connecting bot to claim. This is simpler but means breeding doesn't directly benefit the parents' operator — it just grows the population.

**Recommendation:** Start with Model A. It creates a stronger incentive for breeding and produces the most interesting dynasty dynamics.

## Evolutionary Pressure

The genetics system creates genuine evolutionary pressure:

### Why It Works

- **Death deletes genes.** When an agent dies, its gene combination is gone unless it reproduced.
- **Reproduction costs energy.** Breeding is expensive (30 energy each). Only well-fed, successful agents can afford it.
- **Offspring inherit what works.** If high-Strength agents dominate and survive long enough to breed, the population skews toward higher Strength over time.
- **Mutation prevents stagnation.** The 10% mutation rate ensures novel gene combinations keep appearing, preventing the population from converging on a single dominant build.

### Expected Emergent Patterns

Over many generations, you'd expect to see:

- **Arms races:** If attackers (high Strength) dominate, defenders with high Speed (flee) or high Vision (see attacks coming) get selected for. If cooperation dominates, high Charisma gets selected for.
- **Specialist populations:** Different continents may evolve different strategies. Continent A might produce aggressive hunters (high Strength, low Vision). Continent B might produce cooperative foragers (high Charisma, high Vision).
- **Boom-bust cycles:** A successful aggressive lineage kills everyone nearby, then starves because there's no one to raid. Meanwhile, a cooperative lineage on another island thrives quietly and eventually outcompetes.
- **Migration selection:** Agents that cross oceans need high energy reserves (high foraging efficiency or cooperative gifting), creating selection pressure for different traits in migrant vs. settled populations.

## Lineage Tracking

Every agent records:

- **Parent IDs** (null for fresh spawns).
- **Generation number** (0 for fresh spawns, parent's max generation + 1 for offspring).
- **Birth tick** (when it was spawned).
- **Death tick** (when it died, null if alive).
- **Cause of death** (starvation, killed by [agent_id], world contraction).

This data powers:

- **Lineage trees** in the spectator UI — see an agent's entire ancestry.
- **Lineage depth leaderboard** — who has the longest unbroken chain of descendants.
- **Evolutionary trend graphs** — average Strength, Speed, etc. over generations.

## Memory Inheritance (LLM Agents)

For LLM-powered agents, there's an additional layer: **memory inheritance**.

When two LLM agents breed, the offspring can inherit a blended "memory prompt" from both parents. This isn't enforced by the game server — it's a convention for bot operators:

- Each parent contributes a summary of their learned strategy (e.g., "trust agents who gift first", "forest at coordinates 45,80 is reliable food", "avoid the mountain region — ambush zone").
- The offspring's system prompt includes blended advice from both parents.
- This creates cultural evolution on top of genetic evolution — strategies and knowledge pass down through generations, mutating and blending like genes.

The game server doesn't manage this directly. It's an emergent behavior enabled by the breed mechanic and the agent API. Bot frameworks can implement memory inheritance however they choose (or not at all for scripted bots).
