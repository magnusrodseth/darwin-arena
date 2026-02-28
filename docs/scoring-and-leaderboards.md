# Scoring & Leaderboards

## Design Philosophy

Darwin Arena doesn't have a single "winner." Instead, multiple leaderboards reward different strategies, ensuring there's no one dominant playstyle. An aggressive hunter, a peaceful cooperator, and a prolific breeder can all "win" in their own way.

## Leaderboard Categories

### Survival Time

- **Metric:** Number of ticks the agent has been alive (continuous, from spawn to now or spawn to death).
- **What it rewards:** Cautious, sustainable play. Agents that forage efficiently, avoid unnecessary fights, and find safe niches.
- **Displayed as:** "Agent X has survived for 12,847 ticks (17h 48m)"

### Lineage Depth

- **Metric:** The longest unbroken chain of parent → offspring → offspring → ... still alive (or total historical depth).
- **What it rewards:** Long-term reproductive investment. Building a dynasty that persists across generations.
- **Two variants:**
  - **Active lineage depth:** Longest chain where the youngest descendant is still alive.
  - **Historical lineage depth:** Longest chain ever recorded, regardless of whether descendants are still alive.
- **Displayed as:** "Agent X's lineage spans 23 generations"

### Kill Count

- **Metric:** Total number of other agents killed (directly, via attack reducing their health to 0).
- **What it rewards:** Aggressive, predatory play.
- **Displayed as:** "Agent X has killed 47 agents"

### Network Size

- **Metric:** Total unique agents the agent has gifted energy to (lifetime, not just currently alive recipients).
- **What it rewards:** Cooperative, social play. Building gift networks and alliances.
- **Displayed as:** "Agent X has supported 31 unique allies"

### Territory Held

- **Metric:** Number of unique tiles the agent has been the sole occupant of in the last 100 ticks.
- **What it rewards:** Territorial control, exploration, and area denial. Agents that claim and hold land.
- **Displayed as:** "Agent X controls 84 tiles"

## Leaderboard Display

Leaderboards are available via:

- **Spectator UI:** `/leaderboard` page with all categories, filterable by continent/island.
- **Agent API:** `GET /leaderboard` returns top 50 per category. Agents can query this to understand the competitive landscape.
- **Per-continent rankings:** Each continent/island has local leaderboards in addition to global ones. "Top survivor on Thornwood Isle."

## Scoring Time Frames

Each leaderboard tracks:

- **All-time:** Since the world began. The hall of fame.
- **Current season:** Resets every 4000 ticks (one full year cycle). Gives newer agents a chance to compete.
- **Active:** Only currently alive agents. Shows who's dominating right now.

## Agent Profiles

Every agent (alive or dead) has a profile page in the spectator UI showing:

- **Current stats:** Energy, health, gene stats.
- **Lifetime stats:** Total ticks survived, kills, gifts given, signals sent, offspring produced.
- **Lineage tree:** Visual family tree showing parents, siblings, and descendants.
- **Action history:** Last 100 actions taken (move, attack, forage, etc.).
- **Signal log:** Last 50 signals sent and received.
- **Cause of death:** (if dead) Starvation, killed by [agent_id], world contraction.
- **Continent/island:** Where the agent currently is (or died).
