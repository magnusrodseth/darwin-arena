import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { timingSafeEqual } from 'node:crypto';
import { DbConnection } from '@/module_bindings';
import { Identity } from 'spacetimedb';
import type { Agent, Tile, WorldState } from '@/module_bindings/types';
import { hashApiKey, extractBearerToken } from './api-auth';

const HOST = process.env.VITE_SPACETIMEDB_HOST ?? 'wss://maincloud.spacetimedb.com';
const DB_NAME = process.env.VITE_SPACETIMEDB_DB_NAME ?? 'darwin-arena-htp1d';

/**
 * The proxy's SpacetimeDB identity token is persisted so restarts keep the
 * same identity. Without this, agents registered through the API (whose
 * controllerId is the proxy identity) become permanently uncontrollable
 * after every server restart.
 */
const TOKEN_FILE = join(process.cwd(), '.spacetime-proxy-token');

function loadProxyToken(): string | undefined {
  try {
    const token = readFileSync(TOKEN_FILE, 'utf8').trim();
    return token.length > 0 ? token : undefined;
  } catch {
    return undefined;
  }
}

function saveProxyToken(token: string): void {
  try {
    writeFileSync(TOKEN_FILE, token, { mode: 0o600 });
  } catch (err) {
    console.error('[api-proxy] Failed to persist identity token:', err);
  }
}

// ── Recent-event ring buffer ──
// Event tables are transient (auto-deleted after each transaction), so the
// proxy captures them via onInsert and keeps a short in-memory history that
// /api/agent/world serves to bots. Lost on restart; that is acceptable for
// a rolling perception window.

export type RecentEvent = {
  type: 'combat' | 'death' | 'birth' | 'signal';
  tick: bigint;
  x: number;
  y: number;
  data: Record<string, unknown>;
};

const EVENT_BUFFER_CAP = 600;
const recentEvents: RecentEvent[] = [];

function pushEvent(event: RecentEvent): void {
  recentEvents.push(event);
  if (recentEvents.length > EVENT_BUFFER_CAP) {
    recentEvents.splice(0, recentEvents.length - EVENT_BUFFER_CAP);
  }
}

/** Events within `radius` (Chebyshev) of (x, y) whose tick >= sinceTick. */
export function getRecentEventsNear(
  x: number,
  y: number,
  radius: number,
  sinceTick: bigint
): RecentEvent[] {
  return recentEvents.filter(
    (e) =>
      e.tick >= sinceTick &&
      Math.abs(e.x - x) <= radius &&
      Math.abs(e.y - y) <= radius
  );
}

/** The most recent death event for a given agent id, if still in the buffer. */
export function findDeathEvent(agentId: bigint): RecentEvent | null {
  for (let i = recentEvents.length - 1; i >= 0; i--) {
    const e = recentEvents[i];
    if (e.type === 'death' && e.data.agentId === agentId.toString()) return e;
  }
  return null;
}

type ProxyState = {
  conn: DbConnection | null;
  identity: Identity | null;
  connected: boolean;
  subscribed: boolean;
  connectPromise: Promise<void> | null;
};

const state: ProxyState = {
  conn: null,
  identity: null,
  connected: false,
  subscribed: false,
  connectPromise: null,
};

function registerEventHandlers(conn: DbConnection): void {
  conn.db.combatEvent.onInsert((_ctx, e) => {
    pushEvent({
      type: 'combat',
      tick: e.tick,
      x: e.x,
      y: e.y,
      data: {
        attackerId: e.attackerId.toString(),
        attackerName: e.attackerName,
        defenderId: e.defenderId.toString(),
        defenderName: e.defenderName,
        damage: e.damage,
      },
    });
  });

  conn.db.deathEvent.onInsert((_ctx, e) => {
    pushEvent({
      type: 'death',
      tick: e.tick,
      x: e.x,
      y: e.y,
      data: {
        agentId: e.agentId.toString(),
        agentName: e.agentName,
        causeOfDeath: e.causeOfDeath,
        ticksSurvived: e.ticksSurvived.toString(),
        carrionDropped: e.carrionDropped,
      },
    });
  });

  conn.db.birthEvent.onInsert((_ctx, e) => {
    pushEvent({
      type: 'birth',
      tick: e.tick,
      x: e.x,
      y: e.y,
      data: {
        offspringId: e.offspringId.toString(),
        offspringName: e.offspringName,
        parentAName: e.parentAName,
        parentBName: e.parentBName,
        generation: e.generation,
      },
    });
  });

  conn.db.signal.onInsert((_ctx, s) => {
    pushEvent({
      type: 'signal',
      tick: s.tick,
      x: s.x,
      y: s.y,
      data: {
        senderId: s.senderId.toString(),
        senderCharisma: s.senderCharisma,
        message: s.message,
        radius: s.radius,
        claimType: s.claimType ?? null,
        claimVerified: s.claimVerified ?? null,
      },
    });
  });
}

/** Ensure the proxy is connected and subscribed. Returns the live connection. */
export async function getProxy(): Promise<DbConnection> {
  if (state.conn && state.connected && state.subscribed) {
    return state.conn;
  }

  if (state.connectPromise) {
    await state.connectPromise;
    return state.conn!;
  }

  state.connectPromise = new Promise<void>((resolve, reject) => {
    const builder = DbConnection.builder()
      .withUri(HOST)
      .withDatabaseName(DB_NAME)
      .onConnect((conn, identity, token) => {
        console.log('[api-proxy] Connected as', identity.toHexString());
        state.conn = conn;
        state.identity = identity;
        state.connected = true;
        if (token) saveProxyToken(token);

        registerEventHandlers(conn);

        conn
          .subscriptionBuilder()
          .onApplied(() => {
            console.log('[api-proxy] Subscription active');
            state.subscribed = true;
            resolve();
          })
          .onError((e) => {
            console.error('[api-proxy] Subscription error:', e);
            reject(e);
          })
          .subscribe([
            'SELECT * FROM agent',
            'SELECT * FROM tile',
            'SELECT * FROM world_state',
            'SELECT * FROM api_key',
            'SELECT * FROM combat_event',
            'SELECT * FROM death_event',
            'SELECT * FROM birth_event',
            'SELECT * FROM signal',
          ]);
      })
      .onConnectError((_ctx, err) => {
        console.error('[api-proxy] Connection error:', err);
        state.connected = false;
        state.connectPromise = null;
        reject(err);
      })
      .onDisconnect(() => {
        console.log('[api-proxy] Disconnected');
        state.conn = null;
        state.connected = false;
        state.subscribed = false;
        state.connectPromise = null;
      });

    const savedToken = loadProxyToken();
    const conn = (savedToken ? builder.withToken(savedToken) : builder).build();

    state.conn = conn;
  });

  await state.connectPromise;
  return state.conn!;
}

/**
 * Look up an API key hash in the subscribed api_key table.
 * Uses a constant-time comparison per row so lookup timing does not leak
 * which stored hash prefix-matched. Returns the agentId or null.
 */
export function resolveApiKey(keyHash: string): bigint | null {
  const conn = state.conn;
  if (!conn || !state.subscribed) return null;

  const target = Buffer.from(keyHash, 'utf8');
  let found: bigint | null = null;
  for (const row of conn.db.apiKey.iter()) {
    const candidate = Buffer.from(row.keyHash, 'utf8');
    if (candidate.length === target.length && timingSafeEqual(candidate, target)) {
      found = row.agentId;
    }
  }
  return found;
}

/** Authenticate a request. Returns agentId or null. */
export function authenticateRequest(request: Request): bigint | null {
  const token = extractBearerToken(request);
  if (!token) return null;
  const hash = hashApiKey(token);
  return resolveApiKey(hash);
}

/** Get an agent by ID from the subscription cache. */
export function getAgent(agentId: bigint): Agent | null {
  const conn = state.conn;
  if (!conn || !state.subscribed) return null;
  return conn.db.agent.id.find(agentId) ?? null;
}

/** Get world state singleton. */
export function getWorldState(): WorldState | null {
  const conn = state.conn;
  if (!conn || !state.subscribed) return null;
  return conn.db.worldState.id.find(0n) ?? null;
}

/** Get all tiles within vision radius of a position (Chebyshev distance). */
export function getNearbyTiles(x: number, y: number, vision: number): Tile[] {
  const conn = state.conn;
  if (!conn || !state.subscribed) return [];

  const tiles: Tile[] = [];
  for (const t of conn.db.tile.iter()) {
    if (Math.abs(t.x - x) <= vision && Math.abs(t.y - y) <= vision) {
      tiles.push(t);
    }
  }
  return tiles;
}

/** Get all agents within vision radius of a position (Chebyshev distance). */
export function getNearbyAgents(x: number, y: number, vision: number, excludeId?: bigint): Agent[] {
  const conn = state.conn;
  if (!conn || !state.subscribed) return [];

  const agents: Agent[] = [];
  for (const a of conn.db.agent.iter()) {
    if (excludeId !== undefined && a.id === excludeId) continue;
    if (Math.abs(a.x - x) <= vision && Math.abs(a.y - y) <= vision) {
      agents.push(a);
    }
  }
  return agents;
}

/** Call the api_register_agent reducer. */
export async function registerAgent(name: string, keyHash: string): Promise<void> {
  const conn = await getProxy();
  conn.reducers.apiRegisterAgent({ name, keyHash });
}

/** Call the submit_action reducer for an API agent. */
export async function submitAction(agentId: bigint, actionJson: string): Promise<void> {
  const conn = await getProxy();
  conn.reducers.submitAction({ agentId, actionJson });
}

/** Check if the proxy is connected and subscribed. */
export function isProxyHealthy(): boolean {
  return state.connected && state.subscribed;
}
