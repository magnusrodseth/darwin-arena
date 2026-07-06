import type { TileData, TileType } from './types';
import type { Rng } from './rng';
import { nextInt } from './rng';

/**
 * Economy calibration (July 2026): the population's passive+movement burn is
 * ~1.5 energy/agent/tick, so sustainable population ≈ total respawn flux / 1.5.
 * Flux per tile ≈ avgYield / respawnTicks. These numbers target a flux of
 * ~350 energy/tick on a ~2100-foragable-tile world → ~230 agents sustained
 * by plants alone, with carrion recycling and gifts on top.
 */
const FORAGE_YIELD: Partial<Record<TileType, [number, number]>> = {
  forest:   [8, 20],
  plains:   [2, 8],
  mountain: [2, 6],
  desert:   [1, 3],
};

export function canForage(tile: TileData): boolean {
  if (tile.carrionEnergy > 0) return true;
  return tile.foodAvailable && tile.tileType in FORAGE_YIELD;
}

export function getBiomeBaseRespawnTicks(tileType: TileType): number {
  switch (tileType) {
    case 'forest':   return 60;
    case 'plains':   return 50;
    case 'mountain': return 120;
    case 'desert':   return 300;
    default:         return 100;
  }
}

/** Standing food rots after this many ticks if nobody eats it. */
export const FOOD_DECAY_TICKS = 150;

export function calculateForageYield(
  rng: Rng,
  tile: TileData
): [number, Rng] {
  if (tile.carrionEnergy > 0) {
    return [tile.carrionEnergy, rng];
  }
  const range = FORAGE_YIELD[tile.tileType as TileType];
  if (!range) return [0, rng];
  return nextInt(rng, range[0], range[1]);
}

export function resolveForageContention(
  foragerCount: number,
  totalFood: number,
  rng: Rng
): [number[], Rng] {
  if (foragerCount <= 0) return [[], rng];

  const baseShare = Math.floor(totalFood / foragerCount);
  const excess = totalFood - baseShare * foragerCount;
  const shares = new Array<number>(foragerCount).fill(baseShare);

  let currentRng = rng;
  for (let i = 0; i < excess; i++) {
    const [winnerIndex, nextRng] = nextInt(currentRng, 0, foragerCount - 1);
    shares[winnerIndex] += 1;
    currentRng = nextRng;
  }

  return [shares, currentRng];
}
