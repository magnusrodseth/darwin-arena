import type { TickCtx, TickState } from './types';
import { updateTile } from './state';

export function advanceFoodRespawns(ctx: TickCtx, state: TickState): void {
  for (const tileRow of state.tileByPos.values()) {
    if (
      !tileRow.foodAvailable &&
      tileRow.tileType === 'forest' &&
      tileRow.foodRespawnTick > 0n
    ) {
      if (state.nextTick >= tileRow.foodRespawnTick) {
        updateTile(ctx, state, tileRow, {
          foodAvailable: true,
          foodRespawnTick: 0n,
        });
      }
    }
  }
}
