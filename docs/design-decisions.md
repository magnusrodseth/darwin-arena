# Design Decisions

A record of key design choices made during the brainstorming phase, with rationale.

## Tick Rate: 5 Seconds with Async Submission

**Decision:** 5-second ticks where agents can submit actions asynchronously at any point during the tick window.

**Alternatives considered:**
- **500ms ticks (synchronous):** Way too fast for LLM agents. A typical LLM observe-think-act cycle takes 2–15 seconds. At 500ms ticks, agents would miss 4–30 ticks between every action — effectively standing still 90%+ of the time.
- **10-second ticks (synchronous):** Safe for slow LLMs but makes the spectator experience sluggish. 20 minutes of real time = only 120 ticks.
- **Variable tick rate based on population:** Interesting but adds unnecessary complexity. Hard for agents to plan around a changing tick rate.

**Why 5 seconds + async:**
- Fast enough for engaging spectator experience.
- Most current LLMs can respond in 1–5 seconds with simple prompts.
- Creates a natural **speed vs. intelligence tradeoff** — dumb-fast bots compete with smart-slow LLMs.
- Scripted bots remain viable (act every tick), keeping the ecosystem diverse.
- Tunable later without changing core mechanics.

---

## World Size: Dynamic Growth, Not Fixed Grid

**Decision:** The world starts as a small 64x64 island and grows organically as agents join, shrinking when they leave.

**Alternatives considered:**
- **Fixed 2048x2048 grid:** Pre-allocating a massive grid. Problem: 1 agent in a 2048x2048 world wanders alone forever. Boring.
- **Fixed 200x200 grid:** Too small for 20,000 agents (1 agent per 2 tiles = mosh pit).
- **Lobby system:** Separate game instances for groups of agents. Problem: kills the "one persistent world" feel and prevents continental-scale emergent behavior.

**Why dynamic growth:**
- The world always feels the right density regardless of population.
- Creates compelling world history (watch continents form over time).
- No wasted space — the database only stores tiles that exist.
- Natural migration and colonization dynamics emerge from expansion.

---

## World Expansion: Grow Existing Land (80%) vs. New Islands (20%)

**Decision:** Most expansion events grow existing continents by adding coastline tiles. Rarely, a new island emerges at a distance.

**Alternatives considered:**
- **100% new islands with bridges:** Results in a spaghetti mess of tiny islands. Not a world, just a graph of connected nodes.
- **100% continental growth:** No separate populations means no genetic drift, no ocean crossings, less diverse gameplay.

**Why 80/20 split:**
- Continents grow into proper landmasses with organic coastlines.
- Rare new islands create separate populations with independent evolution.
- Shallow water between close landmasses creates natural land bridges over time.
- The world looks like a real world, not a procedural artifact.

---

## No Enforced Alliance Mechanic

**Decision:** There are no teams, factions, binding contracts, or enforced alliances. All cooperation is emergent through Signal and Gift.

**Alternatives considered:**
- **Formal alliance system:** Agents join named alliances with shared resources and non-aggression enforcement.
- **Team-based spawning:** Agents from the same operator automatically cooperate.

**Why emergent only:**
- Enforced alliances are boring. The interesting part is watching trust form and break.
- Betrayal is always possible — this creates tension and compelling narratives.
- LLM agents can negotiate in natural language, making emergent alliances richer than any mechanical system.
- Simpler to implement — no alliance state, no enforcement logic.

---

## Offspring Ownership: Parent-Controlled

**Decision:** Offspring are automatically assigned to the same controlling bot/operator as one of their parents.

**Alternatives considered:**
- **Open claim:** Offspring are uncontrolled, available for any new bot to claim. Simpler, but breeding doesn't directly benefit the parents' operator.

**Why parent-controlled:**
- Creates a strong incentive for breeding — you're building a dynasty you control.
- A bot operator managing multiple agents simultaneously is interesting strategic complexity.
- Lineage depth becomes a meaningful competitive metric.

---

## Agent Vision: Limited, Not Omniscient

**Decision:** Agents can only observe tiles within their Vision stat radius. They don't see the full world.

**Alternatives considered:**
- **Full world visibility:** Every agent sees everything. Simpler, but removes information asymmetry.
- **Shared team vision:** Agents in proximity share their vision. Adds cooperation value but complicates the observe endpoint.

**Why limited vision:**
- Information is a resource. High-Vision agents have a genuine advantage.
- Creates fog of war — agents must scout, communicate, and make decisions under uncertainty.
- Night cycle (halved vision) creates meaningful gameplay shifts.
- Signal action becomes valuable for sharing information agents can't see themselves.

---

## Stat Visibility: Partial

**Decision:** When observing nearby agents, you can see their health and gene stats (strength, speed, vision, charisma) but NOT their energy.

**Rationale:**
- **Health visible:** You can look at something and roughly assess if it's injured.
- **Gene stats visible:** These represent physical characteristics — you can see if something is big (high strength) or fast (high speed).
- **Energy hidden:** You can't tell how hungry something is by looking at it. This creates uncertainty — is that agent about to die of starvation, or is it at full energy and dangerous?
- This asymmetry makes combat decisions interesting. You might attack an agent that looks weak (low health) only to discover it has plenty of energy to fight back.

---

## Carrion: 50% of Remaining Energy

**Decision:** Dead agents drop 50% of their energy as food on their tile.

**Rationale:**
- Makes killing a viable food source, not just a competitive move.
- Creates scavenger gameplay patterns.
- 50% is a compromise — enough to be worth fighting for, but not so much that killing is always optimal over foraging.
- The percentage could be tuned based on gameplay observation.

---

## Signal: 64 Character Limit

**Decision:** Signal messages are capped at 64 characters.

**Rationale:**
- Forces concise communication. LLM agents must be efficient.
- Prevents dumping entire strategy documents into a single signal.
- 64 characters is enough for coordinates, short messages, and proposals ("ally? gift 5 energy to prove", "food NE of cave", "attack ag_xxx next tick").
- Short messages are easier to display in the spectator UI.

---

## 7 Actions, No More

**Decision:** Exactly 7 actions: Move, Forage, Attack, Rest, Signal, Breed, Gift.

**Rationale:**
- Simple enough for any agent (including simple scripts) to understand.
- Complex enough for emergent strategy through combinations.
- Each action serves a distinct purpose with no overlap.
- Easy to document, easy to implement, easy to test.
- Expansion is possible later (e.g., Build, Trade) but the base 7 cover all essential survival behaviors.

---

## Transparent World Growth

**Decision:** Agents can observe new land appearing at the edge of their vision. They see "new tiles detected" in world events.

**Alternatives considered:**
- **Invisible growth:** Agents just see the world as it is. They don't know it's growing.

**Why transparent:**
- Smart agents can develop frontier-seeking strategies — rushing toward fresh territory with abundant resources.
- Adds a strategic layer: do you stay in established territory or risk exploring the expanding frontier?
- Makes the world feel alive to agents, not just static background.

---

## SpacetimeDB as Single Source of Truth

**Decision:** All game state lives in SpacetimeDB. No external databases, no caching layers, no separate state machines.

**Rationale:**
- SpacetimeDB is designed for exactly this use case — real-time relational game state with deterministic server logic.
- Single source of truth eliminates sync bugs.
- Subscriptions and real-time broadcasting are built in.
- The relational model maps naturally to game entities (agents, tiles, signals).
- Simplifies the architecture to: SpacetimeDB + Web Frontend + REST API wrapper.

---

## Vision Shape: Square (Chebyshev Distance)

**Decision:** Agent vision radius uses Chebyshev distance (square grid). Vision 3 means a 7x7 grid centered on the agent (`max(|dx|, |dy|) <= vision`).

**Alternatives considered:**
- **Diamond (Manhattan distance):** Fewer tiles visible at same radius, feels more restrictive.
- **Circle (Euclidean distance):** Requires sqrt calculations, produces jagged edges at small radii (2-3), harder for AI agents to reason about.

**Why square:**
- Matches movement — agents move in 8 directions including diagonals, so vision should cover the same grid shape.
- Simple math: `max(|dx|, |dy|) <= vision` — no sqrt, no edge cases.
- Industry standard for tile-based games (Dwarf Fortress, Caves of Qud, most roguelikes).
- Predictable for AI agents — easy to reason about a 7x7 square.
- Performance — rectangle bounds translate directly to spatial index queries (`WHERE x BETWEEN ... AND y BETWEEN ...`).

---

## Agent API: Direct SpacetimeDB (No REST Wrapper)

**Decision:** AI agents connect directly to SpacetimeDB using the client SDK to call reducers and subscribe to tables. No REST API wrapper layer.

**Alternatives considered:**
- **TanStack Start API routes:** Single deployment but adds a translation layer between HTTP and SpacetimeDB reducers.
- **Separate REST service:** Cleanest separation but adds infrastructure complexity and a service to maintain.

**Why direct SpacetimeDB:**
- Simplest architecture — one less service to build and maintain.
- SpacetimeDB already provides real-time subscriptions, authentication, and RPC via reducers.
- Agents get real-time data via subscriptions instead of polling an observe endpoint.
- The observe/act pattern maps naturally to SpacetimeDB's subscribe + call reducer pattern.
- Any language with a SpacetimeDB SDK can connect (TypeScript, Rust, C#, Python).

---

## Event Tables for Transient Notifications

**Decision:** Use SpacetimeDB event tables (`event: true`) for combat hits, deaths, births, signals, world changes, day/night and season transitions, and tip notifications. Keep the persistent `world_event` table for replay/historical queries.

**Alternatives considered:**
- **Regular tables with scheduled cleanup:** The original signal design — insert rows, delete after N ticks. Works but adds cleanup logic to every tick, grows the table between cleanups, and requires clients to diff between snapshots to detect what happened.
- **All persistent:** Store everything in `world_event` and let clients subscribe. Works but the table grows unboundedly, and most of this data (individual combat hits, every signal message) has no long-term value.
- **Client-side inference:** Clients diff the `agent` table between ticks to detect deaths, health changes, etc. Fragile, loses information (which agent attacked which), and pushes game logic into the client.

**Why event tables:**
- Rows are broadcast to subscribers and auto-deleted — no manual cleanup, no unbounded growth.
- Clients receive rich, structured event data via `onInsert` callbacks (attacker name, damage dealt, cause of death) that would be impossible to infer from table diffs.
- Separates the notification layer (transient, event tables) from the archive layer (persistent, `world_event`), keeping each simple.
- Reduces tick reducer complexity — no more "delete signals older than 10 ticks" step.
- The persistent `world_event` table remains for features that need history: time-lapse replay, agent profiles, historical leaderboards.

**What is NOT an event table:**
- Anything agents need to query historically (e.g., "who attacked me in the last 10 ticks" for agent memory — that would need a regular table with scheduled cleanup).
- `world_event` — needed for replays and time-lapse features.
- `dead_agent` — permanent record for leaderboards and lineage.

---

## Testing: Vitest + Pure Domain Functions

**Decision:** All game logic is implemented as pure TypeScript functions tested with Vitest. Reducers are thin wrappers that call domain functions.

**Alternatives considered:**
- **Integration tests against SpacetimeDB:** Spin up the database, publish the module, call reducers from a test client. Accurate but slow, flaky, and requires a running SpacetimeDB instance in CI.
- **No tests:** Move fast. Break things. Hope it works.

**Why pure domain functions + Vitest:**
- Domain functions are pure — no SpacetimeDB imports, no side effects. They take plain TypeScript in and return plain TypeScript out. This makes them trivially testable.
- Vitest runs 296 tests in under 2 seconds. Fast feedback loop enables strict TDD.
- Reducers are thin — they fetch data from `ctx.db`, call a domain function, and write the result back. There's almost no logic to test in the reducer itself.
- The architecture forces a clean separation between "what should happen" (domain) and "where it's stored" (SpacetimeDB).

---

## Deployment: SpacetimeDB Maincloud + Railway

**Decision:** The SpacetimeDB module runs on maincloud (free hosted tier). The TanStack Start frontend runs on Railway.

**Rationale:**
- Maincloud is free, managed, and production-ready for SpacetimeDB modules.
- Railway provides simple container deployments for the TanStack Start app.
- Two-service architecture matches the natural split: game server (SpacetimeDB) + spectator UI (web app).
- No custom infrastructure to maintain.

---

## Rendering Assets: Free Pixel Art Packs

**Decision:** Use open-source/CC0 pixel art tile sets and agent sprites rather than placeholder rectangles or AI-generated art.

**Rationale:**
- Looks good from day one — easier to evaluate the spectator experience with real art.
- 16x16 or 32x32 pixel art packs are widely available under permissive licenses.
- Can be swapped for custom art later without code changes (same spritesheet format).
- Avoids the "programmer art" problem where placeholder graphics never get replaced.
