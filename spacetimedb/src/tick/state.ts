import type { TickCtx, TickState, AgentRow, TileRow, WorldStateRow, MutableRng } from './types';
import type { TileData, TileType, AgentAction } from '../domain/types';
import { createRng } from '../domain/rng';
import { parseAction, groupActionsByType } from '../domain/tick';

/** Build "x,y" key for tile position lookup. */
export function tileKey(x: number, y: number): string {
  return `${x},${y}`;
}

/** Convert a TileRow to a pure-domain TileData. */
export function tileToData(row: TileRow): TileData {
  return {
    x: row.x,
    y: row.y,
    tileType: row.tileType as TileType,
    foodAvailable: row.foodAvailable,
    carrionEnergy: row.carrionEnergy,
  };
}

/** Update an agent in both the DB and the in-memory map. */
export function updateAgent(
  ctx: TickCtx,
  state: TickState,
  id: string,
  changes: Partial<AgentRow>
): AgentRow {
  const current = state.agentById.get(id)!;
  const updated = { ...current, ...changes };
  ctx.db.agent.id.update(updated);
  state.agentById.set(id, updated);
  return updated;
}

/** Update a tile in both the DB and the in-memory map. */
export function updateTile(
  ctx: TickCtx,
  state: TickState,
  tileRow: TileRow,
  changes: Partial<TileRow>
): TileRow {
  const updated = { ...tileRow, ...changes };
  ctx.db.tile.id.update(updated);
  state.tileByPos.set(tileKey(updated.x, updated.y), updated);
  return updated;
}

/** Collect all agents, tiles, and actions into a TickState. */
export function buildTickState(ctx: TickCtx, ws: WorldStateRow): TickState {
  const rng: MutableRng = { value: createRng(Number(ws.rngSeed)) };
  const currentTick = ws.currentTick;
  const nextTick = currentTick + 1n;

  // Collect agents and parse their pending actions
  const agentById = new Map<string, AgentRow>();
  const agentsWithActions: Array<{ agent: AgentRow; action: AgentAction }> = [];

  for (const a of ctx.db.agent.iter()) {
    const agent = a as AgentRow;
    agentById.set(agent.id.toString(), agent);
    if (agent.pendingAction) {
      const action = parseAction(agent.pendingAction);
      if (action) {
        agentsWithActions.push({ agent, action });
      }
    }
  }

  const actionGroups = groupActionsByType(
    agentsWithActions.map((entry) => ({
      agentId: Number(entry.agent.id),
      action: entry.action,
    }))
  );

  // Build tile lookup maps
  const tileByPos = new Map<string, TileRow>();
  const tileDatas: TileData[] = [];

  for (const tileRow of ctx.db.tile.iter()) {
    const row = tileRow as TileRow;
    tileByPos.set(tileKey(row.x, row.y), row);
    tileDatas.push(tileToData(row));
  }

  return {
    rng,
    currentTick,
    nextTick,
    agentById,
    tileByPos,
    tileDatas,
    damageDealt: new Map(),
    lastAttacker: new Map(),
    deathCount: 0,
    birthCount: 0,
    actionGroups,
    newDayNight: ws.dayNight,
    newSeason: ws.season,
    worldState: ws,
  };
}
