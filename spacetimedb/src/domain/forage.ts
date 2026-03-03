import type { TileData, TileType } from './types';
import type { Rng } from './rng';
import { nextInt } from './rng';

const FORAGE_YIELD: Partial<Record<TileType, [number, number]>> = {
  forest:   [5, 15],
  plains:   [1, 5],
  cave:     [2, 8],
  mountain: [1, 3],
};

export function canForage(tile: TileData): boolean {
  if (tile.carrionEnergy > 0) return true;
  return tile.foodAvailable && tile.tileType in FORAGE_YIELD;
}

export function getBiomeBaseRespawnTicks(tileType: TileType): number {
  switch (tileType) {
    case 'forest':   return 400;
    case 'plains':   return 300;
    case 'cave':     return 350;
    case 'mountain': return 600;
    default:         return 400;
  }
}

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
