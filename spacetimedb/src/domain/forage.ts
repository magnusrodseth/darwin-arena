import type { TileData } from './types';
import type { Rng } from './rng';
import { nextInt } from './rng';

export function canForage(tile: TileData): boolean {
  if (tile.carrionEnergy > 0) return true;
  return tile.tileType === 'forest' && tile.foodAvailable;
}

export function calculateForageYield(
  rng: Rng,
  tile: TileData
): [number, Rng] {
  if (tile.carrionEnergy > 0) {
    return [tile.carrionEnergy, rng];
  }
  return nextInt(rng, 5, 15);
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
