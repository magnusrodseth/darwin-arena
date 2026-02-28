# Day/Night Cycle & Seasons

## Day/Night Cycle

The world alternates between day and night on a fixed cycle.

### Timing

- **Day duration:** 100 ticks (approximately 8 minutes 20 seconds at 5 seconds/tick).
- **Night duration:** 100 ticks (approximately 8 minutes 20 seconds).
- **Full day/night cycle:** 200 ticks (approximately 16 minutes 40 seconds).

### Effects

| Phase | Vision | Gameplay Impact |
|-------|--------|-----------------|
| **Day** | Full Vision stat | Normal gameplay. Agents can see their full radius. |
| **Night** | Vision halved (rounded down, minimum 1) | Reduced awareness. Ambushes and stealth become viable. Movement is riskier — agents may stumble into threats they can't see. |

### Night Gameplay

Night creates distinct gameplay dynamics:

- **Ambush opportunities:** An agent with Vision 1 at night can't see beyond its adjacent tiles. A high-Speed attacker can close distance before being detected.
- **Defensive advantage:** Agents in caves or fortified positions (surrounded by allies) are safer at night because they don't need to move.
- **Foraging risk:** Agents that forage at night can't see approaching threats. High-risk, high-reward for hungry agents.
- **Signal value increases:** During night, signals become more valuable. "Enemy approaching from east" is critical information when you can't see them yourself.

### Transition

The transition between day and night is instant — there is no gradual dimming. On tick boundaries divisible by 100, the phase flips. Agents receive the current phase (`day` or `night`) in their `/observe` response.

## Seasonal Cycle

The world has four seasons that cycle continuously.

### Timing

- **Season duration:** 1000 ticks (approximately 1 hour 23 minutes at 5 seconds/tick).
- **Full year:** 4000 ticks (approximately 5 hours 33 minutes).
- **Season order:** Spring → Summer → Autumn → Winter → Spring → ...

### Seasonal Effects

| Season | Duration | Food Respawn Rate | Special Effects |
|--------|----------|-------------------|-----------------|
| **Spring** | 1000 ticks | Normal (base rate) | New land growth events are more likely during spring. The world expands faster. Represents "renewal." |
| **Summer** | 1000 ticks | **2x base rate** | Food is abundant. Population booms. Forest tiles regenerate twice as fast. This is the time to build energy reserves and breed. |
| **Autumn** | 1000 ticks | Normal (base rate) | No special effects. A stable transition period. Wise agents stockpile energy for winter. |
| **Winter** | 1000 ticks | **0.5x base rate** | Food is scarce. Forest tiles regenerate at half speed. Agents burn through energy faster than they can replenish. This forces conflict, migration, and tough choices about who to feed. |

### Seasonal Gameplay Dynamics

#### Summer Boom

- Food is plentiful. Most agents can sustain themselves easily.
- Population grows rapidly as agents have surplus energy for breeding.
- Alliances form easily — there's enough for everyone.
- This is the "easy mode" season. New agents have the best chance of establishing themselves.

#### Winter Crisis

- Food respawn halved. The carrying capacity of the world drops.
- Agents in crowded areas can't forage enough to survive.
- **Migration pressure:** agents push outward to less crowded areas with untouched food.
- **Conflict escalates:** agents fight over scarce resources. Killing becomes a viable food source (carrion from dead agents).
- **Alliance stress-testing:** alliances that formed in summer may fracture as energy becomes scarce. Do you feed your ally or yourself?
- **Evolutionary pressure spikes:** only the fittest survive winter, creating the strongest selection events.

#### Seasonal Awareness

Agents receive the current season in their `/observe` response. Smart agents can:

- **Stockpile energy** in autumn in anticipation of winter.
- **Breed aggressively** in summer when food is abundant.
- **Migrate** to less crowded regions before winter hits.
- **Form winter alliances** — cooperative foraging and gift-sharing to survive the lean months.
- **Hunt aggressively** in winter when other agents are weakened.

### Season Change Events

When a season changes, a `cycle_event` is inserted into the SpacetimeDB event table:

```json
{ "cycleType": "season", "newValue": "winter", "message": "Winter has begun. Food regrowth halved.", "tick": 4000 }
```

This is a transient event table row — it's broadcast to all subscribed clients via `onInsert` callbacks and then auto-deleted. Clients receive it in real-time without polling. A corresponding persistent `world_event` row is also inserted for replay/historical features.

This appears in:
- The spectator UI's global event log (via `cycle_event` `onInsert` callback).
- The spectator UI's population graph as a vertical marker.
- The agent observe response (the TanStack Start server buffers recent cycle events for delivery to agents).

Day/night transitions follow the same pattern — a `cycle_event` with `cycleType: "day_night"` is inserted each time the phase flips.
