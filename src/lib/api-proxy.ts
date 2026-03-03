import { DbConnection } from '@/module_bindings';
import { Identity } from 'spacetimedb';
import type { Agent, Tile, WorldState } from '@/module_bindings/types';
import { hashApiKey, extractBearerToken } from './api-auth';

const HOST = process.env.VITE_SPACETIMEDB_HOST ?? 'wss://maincloud.spacetimedb.com';
const DB_NAME = process.env.VITE_SPACETIMEDB_DB_NAME ?? 'darwin-arena-htp1d';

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
    const conn = DbConnection.builder()
      .withUri(HOST)
      .withDatabaseName(DB_NAME)
      .onConnect((conn, identity, _token) => {
        console.log('[api-proxy] Connected as', identity.toHexString());
        state.conn = conn;
        state.identity = identity;
        state.connected = true;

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
          ]);
      })
      .onConnectError((_ctx, err) => {
        console.error('[api-proxy] Connection error:', err);
        state.connected = false;
        reject(err);
      })
      .onDisconnect(() => {
        console.log('[api-proxy] Disconnected');
        state.connected = false;
        state.subscribed = false;
        state.connectPromise = null;
      })
      .build();

    state.conn = conn;
  });

  await state.connectPromise;
  return state.conn!;
}

/** Look up an API key hash in the subscribed api_key table. Returns the agentId or null. */
export function resolveApiKey(keyHash: string): bigint | null {
  const conn = state.conn;
  if (!conn || !state.subscribed) return null;

  for (const row of conn.db.apiKey.iter()) {
    if (row.keyHash === keyHash) {
      return row.agentId;
    }
  }
  return null;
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

/** Call the api_register_agent reducer. Returns a promise that resolves when the reducer event is received. */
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
