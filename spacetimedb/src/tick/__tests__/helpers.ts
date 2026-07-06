/** Minimal fakes for testing tick-layer modules without a live SpacetimeDB. */
import { createRng } from '../../domain/rng';
import type { TickState, AgentRow, TileRow, WorldStateRow } from '../types';
import { tileKey } from '../state';

/** A fake table keyed by primary key `id`, mimicking ctx.db.<table>. */
export function fakeTable<T extends { id: bigint }>(rows: T[] = []) {
  const byId = new Map<string, T>(rows.map((r) => [r.id.toString(), r]));
  let autoId = rows.reduce((m, r) => (r.id > m ? r.id : m), 0n);
  return {
    id: {
      find: (id: bigint) => byId.get(id.toString()),
      update: (row: T) => {
        byId.set(row.id.toString(), row);
        return row;
      },
      delete: (id: bigint) => {
        byId.delete(id.toString());
      },
    },
    insert: (row: T) => {
      const withId = row.id === 0n ? { ...row, id: ++autoId } : row;
      byId.set(withId.id.toString(), withId);
      return withId;
    },
    iter: () => byId.values(),
    all: () => [...byId.values()],
    size: () => byId.size,
  };
}

export function makeWorldState(overrides: Partial<WorldStateRow> = {}): WorldStateRow {
  return {
    id: 0n,
    currentTick: 100n,
    dayNight: 'day',
    season: 'spring',
    totalAgentsAlive: 0,
    totalAgentsEver: 0n,
    worldCreatedTick: 0n,
    rngSeed: 42n,
    ...overrides,
  };
}

export function makeTile(overrides: Partial<TileRow> = {}): TileRow {
  return {
    id: 1n,
    x: 0,
    y: 0,
    chunkX: 0,
    chunkY: 0,
    tileType: 'forest',
    foodAvailable: false,
    foodRespawnTick: 0n,
    carrionEnergy: 0,
    continentId: 0n,
    createdTick: 0n,
    ...overrides,
  };
}

export function makeAgent(overrides: Partial<AgentRow> = {}): AgentRow {
  return {
    id: 1n,
    name: 'Test-1',
    x: 0,
    y: 0,
    chunkX: 0,
    chunkY: 0,
    energy: 50,
    health: 50,
    strength: 5,
    speed: 2,
    vision: 3,
    charisma: 5,
    bornTick: 0n,
    generation: 0,
    parentAId: undefined,
    parentBId: undefined,
    controllerId: { toHexString: () => 'deadbeef' },
    pendingAction: undefined,
    lastActionTick: 0n,
    kills: 0,
    giftsGivenCount: 0,
    offspringCount: 0,
    territoryScore: 0,
    continentId: 0n,
    aggression: 0,
    trust: 0,
    curiosity: 0,
    generosity: 0,
    sociability: 0,
    primaryValue: 'survival',
    secondaryValue: 'community',
    drive: 'wanderlust',
    memoryPrompt: '',
    betrayalCount: 0,
    giftsReceivedUnique: 0,
    honestSignals: 0,
    dishonestSignals: 0,
    npcType: undefined,
    hiveId: undefined,
    ...overrides,
  };
}

export function makeState(
  overrides: Partial<TickState> & { tiles?: TileRow[]; agents?: AgentRow[] } = {}
): TickState {
  const { tiles = [], agents = [], ...rest } = overrides;
  const ws = rest.worldState ?? makeWorldState();
  const tileByPos = new Map<string, TileRow>(
    tiles.map((t) => [tileKey(t.x, t.y), t])
  );
  const agentById = new Map<string, AgentRow>(
    agents.map((a) => [a.id.toString(), a])
  );
  return {
    rng: { value: createRng(Number(ws.rngSeed)) },
    currentTick: ws.currentTick,
    nextTick: ws.currentTick + 1n,
    agentById,
    tileByPos,
    tileDatas: tiles.map((t) => ({
      x: t.x,
      y: t.y,
      tileType: t.tileType as never,
      foodAvailable: t.foodAvailable,
      carrionEnergy: t.carrionEnergy,
    })),
    damageDealt: new Map(),
    lastAttacker: new Map(),
    deathCount: 0,
    birthCount: 0,
    actionGroups: {},
    newDayNight: ws.dayNight,
    newSeason: ws.season,
    worldState: ws,
    ...rest,
  };
}
