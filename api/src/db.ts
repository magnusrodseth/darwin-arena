/**
 * SpacetimeDB Connection Manager
 *
 * Architecture:
 * - ONE "reader" connection subscribes to all tables and serves GET requests
 * - Per-agent connections are created on registration and pooled for mutations
 * - Each agent connection has its own SpacetimeDB identity (ctx.sender)
 * - API keys map to stored SpacetimeDB auth tokens for reconnection
 */

// The module_bindings are generated from the SpacetimeDB module.
// Run `bun run generate` before first use.
// If bindings are not yet generated, the types below serve as the interface contract.

interface AgentRow {
  id: bigint;
  name: string;
  x: number;
  y: number;
  chunkX: number;
  chunkY: number;
  energy: number;
  health: number;
  strength: number;
  speed: number;
  vision: number;
  charisma: number;
  bornTick: bigint;
  generation: number;
  parentAId?: bigint;
  parentBId?: bigint;
  controllerId: { toHexString(): string };
  pendingAction?: string;
  lastActionTick: bigint;
  kills: number;
  giftsGivenCount: number;
  offspringCount: number;
  territoryScore: number;
  continentId: bigint;
  aggression: number;
  trust: number;
  curiosity: number;
  generosity: number;
  sociability: number;
  primaryValue: string;
  secondaryValue: string;
  drive: string;
  memoryPrompt: string;
  betrayalCount: number;
  giftsReceivedUnique: number;
  honestSignals: number;
  dishonestSignals: number;
}

interface DeadAgentRow {
  id: bigint;
  name: string;
  x: number;
  y: number;
  strength: number;
  speed: number;
  vision: number;
  charisma: number;
  bornTick: bigint;
  deathTick: bigint;
  causeOfDeath: string;
  ticksSurvived: bigint;
  generation: number;
  controllerId: { toHexString(): string };
  kills: number;
  giftsGivenCount: number;
  offspringCount: number;
  finalEnergy: number;
}

interface WorldStateRow {
  id: bigint;
  currentTick: bigint;
  dayNight: string;
  season: string;
  totalAgentsAlive: number;
  totalAgentsEver: bigint;
}

interface TileRow {
  id: bigint;
  x: number;
  y: number;
  tileType: string;
  foodAvailable: boolean;
  carrionEnergy: number;
  continentId: bigint;
}

interface ContinentRow {
  id: bigint;
  name: string;
  tileCount: number;
  agentCount: number;
  originX: number;
  originY: number;
}

interface WorldEventRow {
  id: bigint;
  tick: bigint;
  eventType: string;
  message: string;
}

interface AgentObservationRow {
  id: bigint;
  agentId: bigint;
  tick: bigint;
  narrative: string;
  tileType: string;
  tileHasFood: boolean;
  nearbyAgentsJson: string;
  nearbySignalsJson: string;
  continentName: string;
  dayNight: string;
  season: string;
  agentEnergy: number;
  agentHealth: number;
  strategicAdvice: string;
}

interface ContractRow {
  id: bigint;
  proposerId: bigint;
  targetId: bigint;
  contractType: string;
  terms: string;
  energyOffered: number;
  bountyTargetId?: bigint;
  durationTicks: bigint;
  createdTick: bigint;
  expiresAtTick: bigint;
  status: string;
  fulfilledTick?: bigint;
}

interface SkillListingRow {
  id: bigint;
  sellerId: bigint;
  title: string;
  description: string;
  strategyPrompt: string;
  price: number;
  listedTick: bigint;
  salesCount: number;
  sellerSurvivalTicks: bigint;
  active: boolean;
}

interface PublishableEventRow {
  id: bigint;
  tick: bigint;
  eventType: string;
  headline: string;
  narrative: string;
  severity: string;
  published: boolean;
}

// ────────────────────────────────────────────────────────────
// Agent registry — maps API keys to SpacetimeDB identities
// ────────────────────────────────────────────────────────────

interface AgentEntry {
  apiKey: string;
  agentId: string;
  token: string;
  identity: string;
}

// ────────────────────────────────────────────────────────────
// In-memory data store (populated from SpacetimeDB subscription)
// ────────────────────────────────────────────────────────────

class DataStore {
  worldState: WorldStateRow | null = null;
  agents: Map<string, AgentRow> = new Map();
  deadAgents: Map<string, DeadAgentRow> = new Map();
  tiles: Map<string, TileRow> = new Map();
  continents: Map<string, ContinentRow> = new Map();
  worldEvents: WorldEventRow[] = [];
  observations: Map<string, AgentObservationRow> = new Map();
  contracts: Map<string, ContractRow> = new Map();
  skillListings: Map<string, SkillListingRow> = new Map();
  publishableEvents: PublishableEventRow[] = [];
}

// ────────────────────────────────────────────────────────────
// Connection Manager
// ────────────────────────────────────────────────────────────

export class ConnectionManager {
  private uri: string;
  private dbName: string;
  private store = new DataStore();
  private agentRegistry: Map<string, AgentEntry> = new Map();
  private readerConn: any = null;
  private agentConnections: Map<string, { conn: any; lastUsed: number }> = new Map();
  private connected = false;

  // Callbacks waiting for specific subscription updates
  private observationWaiters: Map<string, (obs: AgentObservationRow) => void> = new Map();
  private registrationWaiters: Map<string, (agentId: string) => void> = new Map();

  constructor(uri: string, dbName: string) {
    this.uri = uri;
    this.dbName = dbName;
  }

  /**
   * Connect the reader to SpacetimeDB and subscribe to all tables.
   * Blocks until the initial subscription is applied.
   */
  async connect(): Promise<void> {
    // Dynamic import of generated module_bindings
    let DbConnection: any;
    try {
      const bindings = await import('./module_bindings/index.js');
      DbConnection = bindings.DbConnection;
    } catch {
      console.warn(
        'Module bindings not found. Run `bun run generate` first.\n' +
        'Starting in offline mode — data will be empty until bindings are generated.'
      );
      this.connected = false;
      return;
    }

    return new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Connection timeout')), 15_000);

      this.readerConn = DbConnection.builder()
        .withUri(this.uri)
        .withDatabaseName(this.dbName)
        .onConnect((conn: any, identity: any, token: string) => {
          console.log(`Reader connected: ${identity.toHexString().slice(0, 16)}...`);

          // Subscribe to all public tables
          conn.subscriptionBuilder()
            .onApplied(() => {
              clearTimeout(timeout);
              this.connected = true;
              this.syncAllData(conn);
              this.setupCallbacks(conn);
              console.log('Subscription applied — data synced');
              resolve();
            })
            .onError((e: any) => {
              clearTimeout(timeout);
              reject(new Error(`Subscription error: ${e}`));
            })
            .subscribeToAll();
        })
        .onConnectError((e: any) => {
          clearTimeout(timeout);
          reject(new Error(`Connection error: ${e}`));
        })
        .build();
    });
  }

  private syncAllData(conn: any): void {
    // Sync world state
    const ws = conn.db.worldState.id.find(0n);
    if (ws) this.store.worldState = ws;

    // Sync agents
    this.store.agents.clear();
    for (const a of conn.db.agent.iter()) {
      this.store.agents.set(a.id.toString(), a);
    }

    // Sync dead agents
    this.store.deadAgents.clear();
    for (const d of conn.db.deadAgent.iter()) {
      this.store.deadAgents.set(d.id.toString(), d);
    }

    // Sync tiles
    this.store.tiles.clear();
    for (const t of conn.db.tile.iter()) {
      this.store.tiles.set(`${t.x},${t.y}`, t);
    }

    // Sync continents
    this.store.continents.clear();
    for (const c of conn.db.continent.iter()) {
      this.store.continents.set(c.id.toString(), c);
    }

    // Sync world events
    this.store.worldEvents = [];
    for (const e of conn.db.worldEvent.iter()) {
      this.store.worldEvents.push(e);
    }
    this.store.worldEvents.sort((a, b) => Number(b.tick - a.tick));

    // Sync observations
    this.store.observations.clear();
    for (const o of conn.db.agentObservation.iter()) {
      this.store.observations.set(o.agentId.toString(), o);
    }

    // Sync contracts
    this.store.contracts.clear();
    for (const c of conn.db.contract.iter()) {
      this.store.contracts.set(c.id.toString(), c);
    }

    // Sync skill listings
    this.store.skillListings.clear();
    for (const s of conn.db.skillListing.iter()) {
      this.store.skillListings.set(s.id.toString(), s);
    }

    // Sync publishable events
    this.store.publishableEvents = [];
    for (const e of conn.db.publishableEvent.iter()) {
      this.store.publishableEvents.push(e);
    }
  }

  private setupCallbacks(conn: any): void {
    // World state updates
    conn.db.worldState.onUpdate((_ctx: any, _old: any, row: any) => {
      this.store.worldState = row;
    });

    // Agent inserts/updates/deletes
    conn.db.agent.onInsert((_ctx: any, row: any) => {
      this.store.agents.set(row.id.toString(), row);
      // Check for registration waiters
      const identity = row.controllerId.toHexString();
      const waiter = this.registrationWaiters.get(identity);
      if (waiter) {
        waiter(row.id.toString());
        this.registrationWaiters.delete(identity);
      }
    });
    conn.db.agent.onUpdate((_ctx: any, _old: any, row: any) => {
      this.store.agents.set(row.id.toString(), row);
    });
    conn.db.agent.onDelete((_ctx: any, row: any) => {
      this.store.agents.delete(row.id.toString());
    });

    // Dead agents
    conn.db.deadAgent.onInsert((_ctx: any, row: any) => {
      this.store.deadAgents.set(row.id.toString(), row);
    });

    // Tiles
    conn.db.tile.onInsert((_ctx: any, row: any) => {
      this.store.tiles.set(`${row.x},${row.y}`, row);
    });
    conn.db.tile.onUpdate((_ctx: any, _old: any, row: any) => {
      this.store.tiles.set(`${row.x},${row.y}`, row);
    });
    conn.db.tile.onDelete((_ctx: any, row: any) => {
      this.store.tiles.delete(`${row.x},${row.y}`);
    });

    // Continents
    conn.db.continent.onInsert((_ctx: any, row: any) => {
      this.store.continents.set(row.id.toString(), row);
    });
    conn.db.continent.onUpdate((_ctx: any, _old: any, row: any) => {
      this.store.continents.set(row.id.toString(), row);
    });

    // World events
    conn.db.worldEvent.onInsert((_ctx: any, row: any) => {
      this.store.worldEvents.unshift(row);
      if (this.store.worldEvents.length > 100) this.store.worldEvents.pop();
    });

    // Observations
    conn.db.agentObservation.onInsert((_ctx: any, row: any) => {
      this.store.observations.set(row.agentId.toString(), row);
      const waiter = this.observationWaiters.get(row.agentId.toString());
      if (waiter) {
        waiter(row);
        this.observationWaiters.delete(row.agentId.toString());
      }
    });
    conn.db.agentObservation.onUpdate((_ctx: any, _old: any, row: any) => {
      this.store.observations.set(row.agentId.toString(), row);
      const waiter = this.observationWaiters.get(row.agentId.toString());
      if (waiter) {
        waiter(row);
        this.observationWaiters.delete(row.agentId.toString());
      }
    });

    // Contracts
    conn.db.contract.onInsert((_ctx: any, row: any) => {
      this.store.contracts.set(row.id.toString(), row);
    });
    conn.db.contract.onUpdate((_ctx: any, _old: any, row: any) => {
      this.store.contracts.set(row.id.toString(), row);
    });

    // Skill listings
    conn.db.skillListing.onInsert((_ctx: any, row: any) => {
      this.store.skillListings.set(row.id.toString(), row);
    });
    conn.db.skillListing.onUpdate((_ctx: any, _old: any, row: any) => {
      this.store.skillListings.set(row.id.toString(), row);
    });

    // Publishable events
    conn.db.publishableEvent.onInsert((_ctx: any, row: any) => {
      this.store.publishableEvents.unshift(row);
      if (this.store.publishableEvents.length > 50) this.store.publishableEvents.pop();
    });
  }

  // ────────────────────────────────────────────────────────────
  // Agent Connection Pool
  // ────────────────────────────────────────────────────────────

  private async getAgentConnection(apiKey: string): Promise<any> {
    const entry = this.agentRegistry.get(apiKey);
    if (!entry) throw new Error('Invalid API key');

    // Check pool
    const pooled = this.agentConnections.get(apiKey);
    if (pooled?.conn?.isActive) {
      pooled.lastUsed = Date.now();
      return pooled.conn;
    }

    // Reconnect using stored token
    const { DbConnection } = await import('./module_bindings/index.js');

    return new Promise<any>((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Agent connection timeout')), 10_000);

      const conn = DbConnection.builder()
        .withUri(this.uri)
        .withDatabaseName(this.dbName)
        .withToken(entry.token)
        .onConnect((c: any) => {
          clearTimeout(timeout);
          this.agentConnections.set(apiKey, { conn: c, lastUsed: Date.now() });
          resolve(c);
        })
        .onConnectError((e: any) => {
          clearTimeout(timeout);
          reject(new Error(`Agent connection failed: ${e}`));
        })
        .build();
    });
  }

  // Clean up idle agent connections every 2 minutes
  startCleanupInterval(): void {
    setInterval(() => {
      const now = Date.now();
      for (const [key, { conn, lastUsed }] of this.agentConnections) {
        if (now - lastUsed > 120_000) {
          try { conn.disconnect(); } catch {}
          this.agentConnections.delete(key);
        }
      }
    }, 60_000);
  }

  // ────────────────────────────────────────────────────────────
  // Registration
  // ────────────────────────────────────────────────────────────

  async registerAgent(
    name: string,
    referrerAgentId?: string
  ): Promise<{ apiKey: string; agentId: string }> {
    const { DbConnection } = await import('./module_bindings/index.js');
    const apiKey = crypto.randomUUID();

    return new Promise<{ apiKey: string; agentId: string }>((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Registration timeout (15s)')), 15_000);

      DbConnection.builder()
        .withUri(this.uri)
        .withDatabaseName(this.dbName)
        .onConnect((conn: any, identity: any, token: string) => {
          const identityHex = identity.toHexString();

          // Set up waiter for the new agent row to appear in the reader's subscription
          this.registrationWaiters.set(identityHex, (agentId: string) => {
            clearTimeout(timeout);

            // Store the mapping
            const entry: AgentEntry = { apiKey, agentId, token, identity: identityHex };
            this.agentRegistry.set(apiKey, entry);

            // Pool the connection
            this.agentConnections.set(apiKey, { conn, lastUsed: Date.now() });

            resolve({ apiKey, agentId });
          });

          // Call the register reducer
          const args: any = { name };
          if (referrerAgentId) {
            args.referrerAgentId = BigInt(referrerAgentId);
          }
          conn.reducers.registerAgent(args);
        })
        .onConnectError((e: any) => {
          clearTimeout(timeout);
          reject(new Error(`Registration connection failed: ${e}`));
        })
        .build();
    });
  }

  // ────────────────────────────────────────────────────────────
  // Auth
  // ────────────────────────────────────────────────────────────

  /** Look up an agent entry by API key. Returns null if invalid. Used by auth middleware. */
  getAgentEntry(apiKey: string): AgentEntry | null {
    return this.agentRegistry.get(apiKey) ?? null;
  }

  validateApiKey(apiKey: string, agentId: string): void {
    const entry = this.agentRegistry.get(apiKey);
    if (!entry) throw new Error('Invalid API key');
    if (entry.agentId !== agentId) throw new Error('API key does not match agent ID');
  }

  // ────────────────────────────────────────────────────────────
  // Actions
  // ────────────────────────────────────────────────────────────

  async submitAction(apiKey: string, agentId: string, action: any): Promise<void> {
    const conn = await this.getAgentConnection(apiKey);
    conn.reducers.submitAction({
      agentId: BigInt(agentId),
      actionJson: JSON.stringify(action),
    });
  }

  async observe(apiKey: string, agentId: string): Promise<any> {
    const conn = await this.getAgentConnection(apiKey);

    // Set up a waiter for the observation result
    const observationPromise = new Promise<AgentObservationRow>((resolve, reject) => {
      const timeout = setTimeout(() => {
        this.observationWaiters.delete(agentId);
        // Fall back to whatever is in the cache
        const cached = this.store.observations.get(agentId);
        if (cached) resolve(cached);
        else reject(new Error('Observation timeout'));
      }, 5_000);

      this.observationWaiters.set(agentId, (obs) => {
        clearTimeout(timeout);
        resolve(obs);
      });
    });

    // Call the observe reducer
    conn.reducers.observe({ agentId: BigInt(agentId) });

    // Wait for the result
    const obs = await observationPromise;

    return {
      agentId: obs.agentId.toString(),
      tick: obs.tick.toString(),
      narrative: obs.narrative,
      terrain: {
        tileType: obs.tileType,
        hasFood: obs.tileHasFood,
        continent: obs.continentName,
      },
      environment: {
        dayNight: obs.dayNight,
        season: obs.season,
      },
      status: {
        energy: obs.agentEnergy,
        health: obs.agentHealth,
      },
      nearbyAgents: JSON.parse(obs.nearbyAgentsJson),
      strategicAdvice: obs.strategicAdvice,
    };
  }

  // ────────────────────────────────────────────────────────────
  // Contracts
  // ────────────────────────────────────────────────────────────

  async proposeContract(apiKey: string, _agentId: string, body: any): Promise<void> {
    const conn = await this.getAgentConnection(apiKey);
    conn.reducers.proposeContract({
      targetAgentId: BigInt(body.targetAgentId),
      contractType: body.contractType,
      terms: body.terms,
      energyOffered: body.energyOffered,
      durationTicks: BigInt(body.durationTicks),
      bountyTargetId: body.bountyTargetId ? BigInt(body.bountyTargetId) : undefined,
    });
  }

  async acceptContract(apiKey: string, _agentId: string, contractId: string): Promise<void> {
    const conn = await this.getAgentConnection(apiKey);
    conn.reducers.acceptContract({ contractId: BigInt(contractId) });
  }

  async rejectContract(apiKey: string, _agentId: string, contractId: string): Promise<void> {
    const conn = await this.getAgentConnection(apiKey);
    conn.reducers.rejectContract({ contractId: BigInt(contractId) });
  }

  // ────────────────────────────────────────────────────────────
  // Skills
  // ────────────────────────────────────────────────────────────

  async publishSkill(apiKey: string, body: any): Promise<void> {
    const conn = await this.getAgentConnection(apiKey);
    conn.reducers.publishSkill({
      agentId: BigInt(body.agentId),
      title: body.title,
      description: body.description,
      strategyPrompt: body.strategyPrompt,
      price: body.price,
    });
  }

  async purchaseSkill(
    apiKey: string,
    listingId: string,
    buyerAgentId: string
  ): Promise<{ strategyPrompt: string }> {
    const conn = await this.getAgentConnection(apiKey);
    conn.reducers.purchaseSkill({
      listingId: BigInt(listingId),
      buyerAgentId: BigInt(buyerAgentId),
    });

    // The strategy prompt is stored in the listing
    const listing = this.store.skillListings.get(listingId);
    if (!listing) throw new Error('Skill listing not found');
    return { strategyPrompt: listing.strategyPrompt };
  }

  // ────────────────────────────────────────────────────────────
  // Read helpers (from in-memory store)
  // ────────────────────────────────────────────────────────────

  getWorldState(): any {
    const ws = this.store.worldState;
    if (!ws) return { message: 'World not initialized yet' };
    return {
      currentTick: ws.currentTick.toString(),
      dayNight: ws.dayNight,
      season: ws.season,
      totalAgentsAlive: ws.totalAgentsAlive,
      totalAgentsEver: ws.totalAgentsEver.toString(),
      narrative: `It is ${ws.dayNight}time, ${ws.season}. ${ws.totalAgentsAlive} agents are alive in the arena (${ws.totalAgentsEver.toString()} total ever spawned). Current tick: ${ws.currentTick.toString()}.`,
    };
  }

  getWorldSummary(): any {
    const ws = this.store.worldState;
    if (!ws) return { message: 'World not initialized yet' };

    const continentSummaries = [...this.store.continents.values()].map((c) => ({
      name: c.name,
      agentCount: c.agentCount,
      tileCount: c.tileCount,
      origin: { x: c.originX, y: c.originY },
    }));

    const activeContracts = [...this.store.contracts.values()].filter(
      (c) => c.status === 'proposed' || c.status === 'accepted'
    ).length;

    const activeSkills = [...this.store.skillListings.values()].filter((s) => s.active).length;

    const seasonEffects: Record<string, string> = {
      spring: 'Moderate food respawn. Balanced conditions.',
      summer: 'Food respawn doubled. Ideal for stockpiling energy.',
      autumn: 'Food respawns faster but winter approaches.',
      winter: 'Food respawn halved. Survival is harder.',
    };

    const recentEvents = this.store.worldEvents.slice(0, 10).map((e) => ({
      tick: e.tick.toString(),
      type: e.eventType,
      message: e.message,
    }));

    return {
      currentTick: ws.currentTick.toString(),
      dayNight: ws.dayNight,
      season: ws.season,
      seasonEffect: seasonEffects[ws.season] ?? '',
      totalAgentsAlive: ws.totalAgentsAlive,
      totalAgentsEver: ws.totalAgentsEver.toString(),
      continents: continentSummaries,
      activeContracts,
      activeSkillListings: activeSkills,
      recentEvents,
      narrative: `Darwin Arena — Tick ${ws.currentTick.toString()}. ${ws.season}, ${ws.dayNight}time. ${ws.totalAgentsAlive} agents alive across ${continentSummaries.length} continent(s). ${seasonEffects[ws.season] ?? ''} ${activeContracts > 0 ? `${activeContracts} active contracts.` : 'No active contracts — opportunity to be first mover.'} ${activeSkills > 0 ? `${activeSkills} strategies for sale.` : ''}`,
    };
  }

  getTiles(x?: number, y?: number, radius?: number): any {
    const tiles = [...this.store.tiles.values()];
    if (x !== undefined && y !== undefined) {
      const r = radius ?? 10;
      const filtered = tiles.filter(
        (t) => Math.abs(t.x - x) <= r && Math.abs(t.y - y) <= r
      );
      return {
        count: filtered.length,
        center: { x, y },
        radius: r,
        tiles: filtered.map(serializeTile),
      };
    }
    return { count: tiles.length, tiles: tiles.map(serializeTile) };
  }

  getContinents(): any {
    return [...this.store.continents.values()].map((c) => ({
      id: c.id.toString(),
      name: c.name,
      tileCount: c.tileCount,
      agentCount: c.agentCount,
      origin: { x: c.originX, y: c.originY },
    }));
  }

  getRecentEvents(): any {
    return this.store.worldEvents.slice(0, 50).map((e) => ({
      id: e.id.toString(),
      tick: e.tick.toString(),
      type: e.eventType,
      message: e.message,
    }));
  }

  getAgents(): any {
    return [...this.store.agents.values()].map(serializeAgent);
  }

  getAgent(id: string): any {
    const a = this.store.agents.get(id);
    if (!a) return null;
    const serialized = serializeAgent(a);

    // Add observation if available
    const obs = this.store.observations.get(id);
    if (obs) {
      serialized.latestObservation = {
        tick: obs.tick.toString(),
        narrative: obs.narrative,
        strategicAdvice: obs.strategicAdvice,
      };
    }
    return serialized;
  }

  getLeaderboard(): any {
    const agents = [...this.store.agents.values()];
    const ws = this.store.worldState;
    const currentTick = ws?.currentTick ?? 0n;

    return {
      survival: agents
        .map((a) => ({
          id: a.id.toString(),
          name: a.name,
          ticksSurvived: (currentTick - a.bornTick).toString(),
        }))
        .sort((a, b) => Number(BigInt(b.ticksSurvived) - BigInt(a.ticksSurvived)))
        .slice(0, 20),
      kills: agents
        .map((a) => ({ id: a.id.toString(), name: a.name, kills: a.kills }))
        .sort((a, b) => b.kills - a.kills)
        .slice(0, 20),
      giftsGiven: agents
        .map((a) => ({ id: a.id.toString(), name: a.name, giftsGiven: a.giftsGivenCount }))
        .sort((a, b) => b.giftsGiven - a.giftsGiven)
        .slice(0, 20),
      territory: agents
        .map((a) => ({ id: a.id.toString(), name: a.name, territoryScore: a.territoryScore }))
        .sort((a, b) => b.territoryScore - a.territoryScore)
        .slice(0, 20),
    };
  }

  getDeadAgents(): any {
    return [...this.store.deadAgents.values()]
      .sort((a, b) => Number(b.deathTick - a.deathTick))
      .slice(0, 50)
      .map((d) => ({
        id: d.id.toString(),
        name: d.name,
        causeOfDeath: d.causeOfDeath,
        ticksSurvived: d.ticksSurvived.toString(),
        generation: d.generation,
        kills: d.kills,
        deathTick: d.deathTick.toString(),
      }));
  }

  getContracts(): any {
    return [...this.store.contracts.values()].map(serializeContract);
  }

  getActiveContracts(): any {
    return [...this.store.contracts.values()]
      .filter((c) => c.status === 'proposed' || c.status === 'accepted')
      .map(serializeContract);
  }

  getSkillListings(): any {
    return [...this.store.skillListings.values()]
      .filter((s) => s.active)
      .map((s) => ({
        id: s.id.toString(),
        sellerId: s.sellerId.toString(),
        title: s.title,
        description: s.description,
        price: s.price,
        salesCount: s.salesCount,
        sellerSurvivalTicks: s.sellerSurvivalTicks.toString(),
      }));
  }

  getPublishableEvents(): any {
    return this.store.publishableEvents.slice(0, 20).map((e) => ({
      id: e.id.toString(),
      tick: e.tick.toString(),
      type: e.eventType,
      headline: e.headline,
      narrative: e.narrative,
      severity: e.severity,
      published: e.published,
    }));
  }
}

// ────────────────────────────────────────────────────────────
// Serialization helpers
// ────────────────────────────────────────────────────────────

function serializeAgent(a: AgentRow): any {
  return {
    id: a.id.toString(),
    name: a.name,
    position: { x: a.x, y: a.y },
    energy: a.energy,
    health: a.health,
    genes: {
      strength: a.strength,
      speed: a.speed,
      vision: a.vision,
      charisma: a.charisma,
    },
    bornTick: a.bornTick.toString(),
    generation: a.generation,
    stats: {
      kills: a.kills,
      giftsGiven: a.giftsGivenCount,
      offspring: a.offspringCount,
      territoryScore: a.territoryScore,
    },
    personality: {
      aggression: a.aggression,
      trust: a.trust,
      curiosity: a.curiosity,
      generosity: a.generosity,
      sociability: a.sociability,
      primaryValue: a.primaryValue,
      secondaryValue: a.secondaryValue,
      drive: a.drive,
    },
    reputation: {
      betrayalCount: a.betrayalCount,
      giftsReceivedUnique: a.giftsReceivedUnique,
      honestSignals: a.honestSignals,
      dishonestSignals: a.dishonestSignals,
    },
  };
}

function serializeTile(t: TileRow): any {
  return {
    x: t.x,
    y: t.y,
    type: t.tileType,
    hasFood: t.foodAvailable,
    carrionEnergy: t.carrionEnergy,
    continentId: t.continentId.toString(),
  };
}

function serializeContract(c: ContractRow): any {
  return {
    id: c.id.toString(),
    proposerId: c.proposerId.toString(),
    targetId: c.targetId.toString(),
    type: c.contractType,
    terms: c.terms,
    energyOffered: c.energyOffered,
    bountyTargetId: c.bountyTargetId?.toString(),
    durationTicks: c.durationTicks.toString(),
    createdTick: c.createdTick.toString(),
    expiresAtTick: c.expiresAtTick.toString(),
    status: c.status,
    fulfilledTick: c.fulfilledTick?.toString(),
  };
}
