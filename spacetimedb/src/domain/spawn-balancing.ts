import type { Position, TileData } from './types';
import type { Rng } from './rng';
import { nextInt } from './rng';
import { chebyshevDistance } from './spatial';

const MIN_AGENTS_FOR_SPAWN = 5;
const OVERCROWDING_RADIUS = 3;
const OVERCROWDING_THRESHOLD = 3;

export function selectSpawnRegion(
  continents: Array<{ id: number; agentCount: number; tileCount: number }>
): number {
  const eligible = continents.filter(
    (c) => c.agentCount >= MIN_AGENTS_FOR_SPAWN
  );

  if (eligible.length === 0) {
    // If no continent has enough agents, fall back to lowest density overall
    if (continents.length === 0) return -1;
    let best = continents[0];
    for (const c of continents) {
      const density = c.agentCount / c.tileCount;
      const bestDensity = best.agentCount / best.tileCount;
      if (density < bestDensity) {
        best = c;
      }
    }
    return best.id;
  }

  let best = eligible[0];
  for (const c of eligible) {
    const density = c.agentCount / c.tileCount;
    const bestDensity = best.agentCount / best.tileCount;
    if (density < bestDensity) {
      best = c;
    }
  }

  return best.id;
}

function isHabitable(tile: TileData): boolean {
  return tile.tileType !== 'shallow_water';
}

function isNearFood(tile: TileData, allTiles: TileData[]): boolean {
  if (tile.foodAvailable || tile.tileType === 'forest') return true;
  for (const other of allTiles) {
    if (
      (other.foodAvailable || other.tileType === 'forest') &&
      chebyshevDistance(tile, other) <= 3
    ) {
      return true;
    }
  }
  return false;
}

function isOvercrowded(pos: Position, agentPositions: Position[]): boolean {
  let nearbyCount = 0;
  for (const agentPos of agentPositions) {
    if (chebyshevDistance(pos, agentPos) <= OVERCROWDING_RADIUS) {
      nearbyCount++;
      if (nearbyCount >= OVERCROWDING_THRESHOLD) return true;
    }
  }
  return false;
}

export function selectSpawnTile(
  tiles: TileData[],
  agentPositions: Position[],
  rng: Rng
): [Position | null, Rng] {
  const candidates = tiles.filter(
    (tile) =>
      isHabitable(tile) &&
      isNearFood(tile, tiles) &&
      !isOvercrowded(tile, agentPositions)
  );

  if (candidates.length === 0) {
    return [null, rng];
  }

  const [index, nextRng] = nextInt(rng, 0, candidates.length - 1);
  const chosen = candidates[index];
  return [{ x: chosen.x, y: chosen.y }, nextRng];
}
