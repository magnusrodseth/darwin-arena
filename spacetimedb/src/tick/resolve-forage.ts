import type { TickCtx, TickState, AgentRow } from './types';
import type { TileData, TileType } from '../domain/types';
import { updateAgent, updateTile, tileKey } from './state';
import {
  canForage,
  calculateForageYield,
  resolveForageContention,
  getBiomeBaseRespawnTicks,
} from '../domain/forage';
import { addEnergy } from '../domain/energy';
import { getSeason, calculateFoodRespawnDelay } from '../domain/seasons';

export function resolveForaging(ctx: TickCtx, state: TickState): void {
  const forageActions = state.actionGroups['forage'] || [];

  // Group foragers by tile position
  const foragersByTile = new Map<
    string,
    Array<{ agentId: string; agent: AgentRow }>
  >();
  for (const entry of forageActions) {
    const a = state.agentById.get(entry.agentId.toString());
    if (!a) continue;
    const key = `${a.x},${a.y}`;
    const group = foragersByTile.get(key) || [];
    group.push({ agentId: entry.agentId.toString(), agent: a });
    foragersByTile.set(key, group);
  }

  for (const [posKey, foragers] of foragersByTile) {
    const [px, py] = posKey.split(',').map(Number);
    const tileRow = state.tileByPos.get(tileKey(px, py));
    if (!tileRow) continue;

    const td: TileData = {
      x: tileRow.x,
      y: tileRow.y,
      tileType: tileRow.tileType as TileType,
      foodAvailable: tileRow.foodAvailable,
      carrionEnergy: tileRow.carrionEnergy,
    };

    if (!canForage(td)) continue;

    const [totalYield, rng1] = calculateForageYield(state.rng.value, td);
    state.rng.value = rng1;

    const [shares, rng2] = resolveForageContention(
      foragers.length,
      totalYield,
      state.rng.value
    );
    state.rng.value = rng2;

    for (let i = 0; i < foragers.length; i++) {
      const f = state.agentById.get(foragers[i].agentId);
      if (!f) continue;
      updateAgent(ctx, state, foragers[i].agentId, {
        energy: addEnergy(f.energy, shares[i]),
      });
    }

    // Deplete food/carrion on tile
    if (td.carrionEnergy > 0) {
      updateTile(ctx, state, tileRow, { carrionEnergy: 0 });
    } else if (td.foodAvailable) {
      const season = getSeason(Number(state.currentTick));
      const baseTicks = getBiomeBaseRespawnTicks(td.tileType);
      const respawnDelay = calculateFoodRespawnDelay(baseTicks, season);
      updateTile(ctx, state, tileRow, {
        foodAvailable: false,
        foodRespawnTick: state.nextTick + BigInt(respawnDelay),
      });
    }
  }
}
