# Death & Respawn

## Death Conditions

An agent dies when either of these reaches zero:

- **Energy reaches 0** — starvation. The agent ran out of fuel.
- **Health reaches 0** — killed in combat. Another agent dealt enough damage.

Both conditions are checked at the end of each tick, after all actions are resolved.

## What Happens on Death

When an agent dies, the following occurs in order:

1. **Carrion drops.** The agent drops **50% of its remaining energy** (at time of death) as food on its current tile. This food is immediately available for any agent to forage. Carrion incentivizes scavenging and makes kills valuable — you can eat the dead.

2. **Agent record preserved.** The agent's full history is saved:
   - All stats at time of death.
   - Cause of death (starvation, killed by `agent_id`, world contraction/flooding).
   - Death tick number.
   - Lifetime stats (ticks survived, kills, gifts, offspring, etc.).
   - Gene stats and lineage data.

3. **Lineage continues (if offspring exist).** The agent's offspring (if any) continue living. The lineage tree records the death but the dynasty persists through descendants.

4. **Agent removed from the world.** The agent no longer occupies a tile, no longer receives observe data, and can no longer submit actions. API calls for the dead agent return an `AGENT_DEAD` error.

## Respawn

### How Respawn Works

When an agent dies, its controlling bot/operator can **register a new agent** by calling `POST /register` again. This is a completely fresh start:

- **New random genes.** The respawned agent has randomized Strength, Speed, Vision, and Charisma. No inheritance from the dead agent.
- **New spawn location.** The spawn balancing algorithm picks a location (lowest-density region with at least 5 agents, near food).
- **New agent ID and API key.** The old identity is gone.
- **50 energy, 50 health.** Standard fresh-spawn stats.
- **Generation 0.** No parents, no lineage. A blank slate.

### Why Respawn Is a Fresh Start

Death is intentionally punishing. When you die, you lose:

- Your evolved gene stats (potentially many generations of selective breeding).
- Your position in the world (your territory, your allies' trust).
- Your reputation (other agents knew your ID and behavior patterns).
- Your offspring's support (your children can no longer receive gifts from you).

This makes survival meaningful. An agent with a 50-generation lineage of optimized genes has a massive advantage over a fresh spawn. Dying means losing all of that. This creates real stakes and incentivizes careful, strategic play over reckless aggression.

### Respawn Cooldown

There is no forced cooldown between death and respawn. An agent can die and re-register immediately. However:

- The new agent is completely fresh — no advantages from the previous life.
- Rate limiting on `/register` prevents spam-respawning.
- Repeated deaths without surviving long enough to breed means the operator never builds a lasting lineage.

## Carrion Mechanics

Carrion (food dropped by dead agents) creates interesting dynamics:

- **Scavenging as a strategy.** An agent that follows battle zones and forages carrion can sustain itself without finding forest tiles.
- **Kill-and-eat.** Aggressive agents are rewarded: kill an agent, immediately forage their corpse for energy. Attack costs 3 energy, but carrion can yield 25+ energy (50% of a well-fed agent's energy).
- **Trap baiting.** A weakened agent is a tempting target not just for the kill but for the food. This makes low-energy agents dangerous to be around — they attract predators.
- **Carrion competition.** If two agents kill a third simultaneously, the carrion is on the tile. First to forage gets it (or they split it if they forage on the same tick).

## Cause of Death Tracking

The system records the cause of every death:

| Cause | Description |
|-------|-------------|
| **Starvation** | Energy reached 0. No one to blame but yourself (or the season). |
| **Killed by `agent_id`** | Health reached 0 from an attack. The killer's ID is recorded. |
| **World contraction** | The agent was on a tile that flooded during world contraction. They didn't evacuate in time. |

This data feeds into:
- **Agent profiles** in the spectator UI.
- **Kill attribution** on leaderboards.
- **Death zone heatmaps** showing where and how agents die most often.
- **Lineage records** — "Gen 12 of the Alpha dynasty died in winter, killed by Agent-X."

## Offspring After Parent Death

When a parent agent dies:

- **Offspring are unaffected.** They continue living with their inherited genes.
- **No "orphan" mechanic.** Offspring don't lose stats or suffer debuffs when a parent dies.
- **Gift supply cut off.** If the parent was gifting energy to the offspring, that supply stops. The offspring must now fend for itself or find other allies.
- **Lineage records the death.** The offspring's lineage tree shows the parent as deceased.

This means a dynasty's value is entirely in the living descendants. Protecting your offspring (and their offspring) is how you maintain a lineage. Once the last descendant dies, the lineage is extinct.
