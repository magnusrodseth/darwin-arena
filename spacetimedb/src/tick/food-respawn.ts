import type { TickCtx, TickState } from './types';
import { updateTile } from './state';
import { nextInt } from '../domain/rng';
import { getBiomeBaseRespawnTicks, FOOD_DECAY_TICKS } from '../domain/forage';
import { getSeason, calculateFoodRespawnDelay } from '../domain/seasons';
import type { TileType } from '../domain/types';

const FOOD_TILE_TYPES = new Set<TileType>(['forest', 'plains', 'mountain', 'desert']);

/**
 * Drives the food lifecycle on every foragable tile:
 * - foodAvailable=false, foodRespawnTick=0n  → bootstrap: schedule seasonal respawn
 * - foodAvailable=false, deadline reached    → food appears, decay deadline set
 * - foodAvailable=true,  foodRespawnTick=0n  → legacy/initial food: set decay deadline
 * - foodAvailable=true,  deadline reached    → food rots, respawn scheduled
 *
 * foodRespawnTick doubles as the decay deadline while food is standing, so no
 * schema change is needed.
 */
export function advanceFoodRespawns(ctx: TickCtx, state: TickState): void {
  const season = getSeason(Number(state.currentTick));

  for (const tileRow of state.tileByPos.values()) {
    if (!FOOD_TILE_TYPES.has(tileRow.tileType as TileType)) continue;

    const baseTicks = getBiomeBaseRespawnTicks(tileRow.tileType as TileType);
    const seasonalDelay = calculateFoodRespawnDelay(baseTicks, season);

    if (tileRow.foodAvailable) {
      if (tileRow.foodRespawnTick === 0n) {
        // Standing food with no decay deadline (initial generation or rows
        // from before decay existed). Give it one, jittered to avoid waves.
        const [jitter, newRng] = nextInt(state.rng.value, 0, FOOD_DECAY_TICKS);
        state.rng.value = newRng;
        updateTile(ctx, state, tileRow, {
          foodRespawnTick: state.nextTick + BigInt(FOOD_DECAY_TICKS + jitter),
        });
      } else if (state.nextTick >= tileRow.foodRespawnTick) {
        // Nobody ate it in time: it rots, and regrowth is scheduled.
        const [jitter, newRng] = nextInt(
          state.rng.value,
          0,
          Math.max(1, Math.floor(seasonalDelay / 2))
        );
        state.rng.value = newRng;
        updateTile(ctx, state, tileRow, {
          foodAvailable: false,
          foodRespawnTick: state.nextTick + BigInt(seasonalDelay + jitter),
        });
      }
    } else {
      if (tileRow.foodRespawnTick === 0n) {
        // Bootstrap: schedule the first respawn with seasonal timing.
        const [jitter, newRng] = nextInt(state.rng.value, 0, seasonalDelay);
        state.rng.value = newRng;
        updateTile(ctx, state, tileRow, {
          foodRespawnTick: state.nextTick + BigInt(seasonalDelay + jitter),
        });
      } else if (state.nextTick >= tileRow.foodRespawnTick) {
        // Respawn fires: food appears with a fresh decay deadline.
        const [jitter, newRng] = nextInt(state.rng.value, 0, 50);
        state.rng.value = newRng;
        updateTile(ctx, state, tileRow, {
          foodAvailable: true,
          foodRespawnTick: state.nextTick + BigInt(FOOD_DECAY_TICKS + jitter),
        });
      } else if (
        tileRow.foodRespawnTick >
        state.nextTick + BigInt(2 * seasonalDelay + FOOD_DECAY_TICKS)
      ) {
        // Deadline scheduled under an older, much slower respawn scale:
        // clamp it so the world converges to the new economy quickly.
        const [jitter, newRng] = nextInt(state.rng.value, 0, seasonalDelay);
        state.rng.value = newRng;
        updateTile(ctx, state, tileRow, {
          foodRespawnTick: state.nextTick + BigInt(seasonalDelay + jitter),
        });
      }
    }
  }
}
