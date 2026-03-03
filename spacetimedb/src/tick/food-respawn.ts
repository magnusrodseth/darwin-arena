import type { TickCtx, TickState } from './types';
import { updateTile } from './state';

const FOOD_TILE_TYPES = new Set(['forest', 'plains', 'cave', 'mountain']);

export function advanceFoodRespawns(ctx: TickCtx, state: TickState): void {
  for (const tileRow of state.tileByPos.values()) {
    if (tileRow.foodAvailable) continue;
    if (!FOOD_TILE_TYPES.has(tileRow.tileType)) continue;

    if (tileRow.foodRespawnTick === 0n) {
      // Bootstrap: tile has never been foraged (non-forest tiles generated before
      // multi-biome food was added). Make food available immediately.
      updateTile(ctx, state, tileRow, { foodAvailable: true });
    } else if (state.nextTick >= tileRow.foodRespawnTick) {
      updateTile(ctx, state, tileRow, {
        foodAvailable: true,
        foodRespawnTick: 0n,
      });
    }
  }
}
