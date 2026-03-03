import type { TickCtx, TickState } from './types';
import { updateTile } from './state';
import { nextInt } from '../domain/rng';
import { getBiomeBaseRespawnTicks } from '../domain/forage';
import type { TileType } from '../domain/types';

const FOOD_TILE_TYPES = new Set<TileType>(['forest', 'plains', 'cave', 'mountain']);

export function advanceFoodRespawns(ctx: TickCtx, state: TickState): void {
  for (const tileRow of state.tileByPos.values()) {
    if (tileRow.foodAvailable) continue;
    if (!FOOD_TILE_TYPES.has(tileRow.tileType as TileType)) continue;

    if (tileRow.foodRespawnTick === 0n) {
      // Bootstrap: tile existed before multi-biome food was added (foodRespawnTick
      // was never set). Schedule a future respawn with jitter rather than granting
      // food immediately — this enforces the scarcity model for existing tiles.
      const baseTicks = getBiomeBaseRespawnTicks(tileRow.tileType as TileType);
      const [jitter, newRng] = nextInt(state.rng.value, 0, baseTicks);
      state.rng.value = newRng;
      const respawnAt = state.nextTick + BigInt(baseTicks + jitter);
      updateTile(ctx, state, tileRow, { foodRespawnTick: respawnAt });
    } else if (state.nextTick >= tileRow.foodRespawnTick) {
      updateTile(ctx, state, tileRow, {
        foodAvailable: true,
        foodRespawnTick: 0n,
      });
    }
  }
}
