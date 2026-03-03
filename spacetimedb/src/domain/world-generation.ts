import type { Position, TileData, TileType } from './types';
import type { Rng } from './rng';
import { nextInt, nextFloat, nextBool } from './rng';
import { chebyshevDistance } from './spatial';

// ─── Food initialization ───

const INITIAL_FOOD_CHANCE: Partial<Record<TileType, number>> = {
  forest:   0.03,
  plains:   0.01,
  cave:     0.02,
  mountain: 0.005,
};

function rollInitialFood(tileType: TileType, roll: number): boolean {
  const chance = INITIAL_FOOD_CHANCE[tileType] ?? 0;
  return roll < chance;
}

// ─── Step 3.2: Origin Island Generation ───

const ORIGIN_SIZE = 64;
const ORIGIN_RADIUS = ORIGIN_SIZE / 2;

/**
 * Generate the origin island centered at (0,0).
 * ~64x64 tiles with organic shape.
 * Biome mix: 60% forest, 30% plains, 5% cave, 5% mountain
 */
export function generateOriginIsland(rng: Rng): [TileData[], Rng] {
  let currentRng = rng;
  const tiles: TileData[] = [];

  // Generate tiles in a rough circle/diamond using noise-based falloff
  for (let y = -ORIGIN_RADIUS; y < ORIGIN_RADIUS; y++) {
    for (let x = -ORIGIN_RADIUS; x < ORIGIN_RADIUS; x++) {
      // Distance from center, normalized to [0,1]
      const dist = Math.sqrt(x * x + y * y) / ORIGIN_RADIUS;

      // Organic falloff: tiles near edge have decreasing probability
      if (dist > 1.0) continue;

      // Add noise to create organic coastline
      const [noise, rng1] = nextFloat(currentRng);
      currentRng = rng1;

      // Keep tile if within organic boundary
      const threshold = dist > 0.7 ? 0.3 + (dist - 0.7) * 2.0 : 0.0;
      if (noise < threshold) continue;

      const [tileType, rng2] = selectBiome(currentRng, dist);
      currentRng = rng2;

      const [foodRoll, rng3] = nextFloat(currentRng);
      currentRng = rng3;
      const foodAvailable = rollInitialFood(tileType, foodRoll);

      tiles.push({
        x,
        y,
        tileType,
        foodAvailable,
        carrionEnergy: 0,
      });
    }
  }

  // Keep only the largest connected component to ensure contiguity
  const contiguousTiles = largestConnectedComponent(tiles);

  return [contiguousTiles, currentRng];
}

function largestConnectedComponent(tiles: TileData[]): TileData[] {
  const tileMap = new Map<string, TileData>();
  for (const t of tiles) tileMap.set(`${t.x},${t.y}`, t);

  const visited = new Set<string>();
  let largestComponent: TileData[] = [];

  for (const tile of tiles) {
    const key = `${tile.x},${tile.y}`;
    if (visited.has(key)) continue;

    // BFS to find this connected component
    const component: TileData[] = [];
    const queue = [key];
    visited.add(key);

    while (queue.length > 0) {
      const current = queue.pop()!;
      component.push(tileMap.get(current)!);
      const [cx, cy] = current.split(',').map(Number);

      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const nk = `${cx + dx},${cy + dy}`;
          if (tileMap.has(nk) && !visited.has(nk)) {
            visited.add(nk);
            queue.push(nk);
          }
        }
      }
    }

    if (component.length > largestComponent.length) {
      largestComponent = component;
    }
  }

  return largestComponent;
}

function selectBiome(rng: Rng, distFromCenter: number): [TileType, Rng] {
  const [roll, nextRng] = nextFloat(rng);

  // Interior land gets more mountains/caves, exterior gets more forest
  if (distFromCenter < 0.3) {
    // Old interior: more mountain/cave
    if (roll < 0.40) return ['forest', nextRng];
    if (roll < 0.70) return ['plains', nextRng];
    if (roll < 0.85) return ['cave', nextRng];
    return ['mountain', nextRng];
  }

  // Standard distribution: 60% forest, 30% plains, 5% cave, 5% mountain
  if (roll < 0.60) return ['forest', nextRng];
  if (roll < 0.90) return ['plains', nextRng];
  if (roll < 0.95) return ['cave', nextRng];
  return ['mountain', nextRng];
}

// ─── Step 3.3: Grow Continent ───

/**
 * Grow an existing continent by adding 30-60 tiles along its coastline.
 * New tile biomes are influenced by adjacent existing tiles.
 */
export function growContinent(
  existingTiles: TileData[],
  rng: Rng
): [TileData[], Rng] {
  let currentRng = rng;

  const existingSet = new Set<string>();
  for (const tile of existingTiles) {
    existingSet.add(`${tile.x},${tile.y}`);
  }

  // Find coastline: existing tiles with at least one empty neighbor
  const coastline = findCoastline(existingTiles, existingSet);

  if (coastline.length === 0) return [[], currentRng];

  // Pick a random section of coastline to grow from
  const [startIdx, rng1] = nextInt(currentRng, 0, coastline.length - 1);
  currentRng = rng1;

  const [targetCount, rng2] = nextInt(currentRng, 30, 60);
  currentRng = rng2;

  const newTiles: TileData[] = [];
  const newSet = new Set<string>();

  // BFS outward from the chosen coastline point
  const startTile = coastline[startIdx];
  const queue: Position[] = getEmptyNeighbors(startTile, existingSet, newSet);

  while (newTiles.length < targetCount && queue.length > 0) {
    // Pick a random candidate from the queue for organic growth
    const [idx, rng3] = nextInt(currentRng, 0, queue.length - 1);
    currentRng = rng3;

    const pos = queue.splice(idx, 1)[0];
    const key = `${pos.x},${pos.y}`;

    if (existingSet.has(key) || newSet.has(key)) continue;

    // Select biome based on neighbors
    const [biome, rng4] = selectBiomeFromNeighbors(
      pos,
      existingTiles,
      newTiles,
      currentRng
    );
    currentRng = rng4;

    const [foodRoll, rng5] = nextFloat(currentRng);
    currentRng = rng5;
    const foodAvailable = rollInitialFood(biome, foodRoll);

    const tile: TileData = {
      x: pos.x,
      y: pos.y,
      tileType: biome,
      foodAvailable,
      carrionEnergy: 0,
    };

    newTiles.push(tile);
    newSet.add(key);

    // Add this tile's empty neighbors to queue
    for (const neighbor of getEmptyNeighbors(pos, existingSet, newSet)) {
      queue.push(neighbor);
    }
  }

  return [newTiles, currentRng];
}

function findCoastline(tiles: TileData[], existingSet: Set<string>): TileData[] {
  return tiles.filter((tile) => {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dy === 0) continue;
        if (!existingSet.has(`${tile.x + dx},${tile.y + dy}`)) {
          return true;
        }
      }
    }
    return false;
  });
}

function getEmptyNeighbors(
  pos: Position,
  existingSet: Set<string>,
  newSet: Set<string>
): Position[] {
  const neighbors: Position[] = [];
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (dx === 0 && dy === 0) continue;
      const nx = pos.x + dx;
      const ny = pos.y + dy;
      const key = `${nx},${ny}`;
      if (!existingSet.has(key) && !newSet.has(key)) {
        neighbors.push({ x: nx, y: ny });
      }
    }
  }
  return neighbors;
}

function selectBiomeFromNeighbors(
  pos: Position,
  existingTiles: TileData[],
  newTiles: TileData[],
  rng: Rng
): [TileType, Rng] {
  // Find adjacent tiles
  const allTiles = [...existingTiles, ...newTiles];
  const adjacent = allTiles.filter(
    (t) => Math.abs(t.x - pos.x) <= 1 && Math.abs(t.y - pos.y) <= 1
  );

  if (adjacent.length === 0) {
    // Fallback: standard distribution
    return selectBiome(rng, 0.5);
  }

  // Count neighbor biomes
  const counts: Record<string, number> = {};
  for (const t of adjacent) {
    counts[t.tileType] = (counts[t.tileType] || 0) + 1;
  }

  // Most common neighbor biome gets 60% chance, rest is random
  const mostCommon = Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0] as TileType;

  const [roll, nextRng] = nextFloat(rng);

  if (roll < 0.60) return [mostCommon, nextRng];
  // Remaining 40%: standard distribution (no cave/mountain on coastline growth)
  if (roll < 0.85) return ['forest', nextRng];
  if (roll < 0.95) return ['plains', nextRng];
  return ['desert', nextRng];
}

// ─── Step 3.4: Emerge Island ───

/**
 * Generate a new island in open water, at least 20 tiles from any existing tile.
 * Returns 40-80 tiles with mixed biomes.
 */
export function emergeIsland(
  existingTiles: TileData[],
  rng: Rng
): [TileData[], Rng] {
  let currentRng = rng;

  // Find a spawn location at least 20 tiles from any existing land
  const [center, rng1] = findIslandSpawnLocation(existingTiles, currentRng);
  currentRng = rng1;

  const [tileCount, rng2] = nextInt(currentRng, 40, 80);
  currentRng = rng2;

  // Generate a small island at the chosen location using BFS
  const tiles: TileData[] = [];
  const tileSet = new Set<string>();

  // Start with center tile
  const centerKey = `${center.x},${center.y}`;
  const [centerBiome, rng3] = selectBiome(currentRng, 0.5);
  currentRng = rng3;

  const [centerFoodRoll, rng3b] = nextFloat(currentRng);
  currentRng = rng3b;
  const centerFood = rollInitialFood(centerBiome, centerFoodRoll);

  tiles.push({
    x: center.x,
    y: center.y,
    tileType: centerBiome,
    foodAvailable: centerFood,
    carrionEnergy: 0,
  });
  tileSet.add(centerKey);

  // BFS outward
  const queue: Position[] = [];
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (dx === 0 && dy === 0) continue;
      queue.push({ x: center.x + dx, y: center.y + dy });
    }
  }

  while (tiles.length < tileCount && queue.length > 0) {
    const [idx, rng4] = nextInt(currentRng, 0, queue.length - 1);
    currentRng = rng4;

    const pos = queue.splice(idx, 1)[0];
    const key = `${pos.x},${pos.y}`;

    if (tileSet.has(key)) continue;

    // Organic shape: skip some edge tiles
    const distFromCenter = chebyshevDistance(pos, center);
    const maxRadius = Math.ceil(Math.sqrt(tileCount));
    if (distFromCenter > maxRadius) continue;

    const [skip, rng5] = nextBool(currentRng, distFromCenter / (maxRadius * 1.5));
    currentRng = rng5;
    if (skip) continue;

    const [biome, rng6] = selectBiome(currentRng, distFromCenter / maxRadius);
    currentRng = rng6;

    const [foodRollE, rng7] = nextFloat(currentRng);
    currentRng = rng7;
    const foodAvail = rollInitialFood(biome, foodRollE);

    tiles.push({
      x: pos.x,
      y: pos.y,
      tileType: biome,
      foodAvailable: foodAvail,
      carrionEnergy: 0,
    });
    tileSet.add(key);

    // Add neighbors to queue
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dy === 0) continue;
        const nx = pos.x + dx;
        const ny = pos.y + dy;
        if (!tileSet.has(`${nx},${ny}`)) {
          queue.push({ x: nx, y: ny });
        }
      }
    }
  }

  return [tiles, currentRng];
}

function findIslandSpawnLocation(
  existingTiles: TileData[],
  rng: Rng
): [Position, Rng] {
  // Add buffer for island radius so that all island tiles stay ≥20 from existing
  const ISLAND_RADIUS_BUFFER = 10;
  const MIN_DISTANCE = 20 + ISLAND_RADIUS_BUFFER;

  if (existingTiles.length === 0) {
    return [{ x: 0, y: 0 }, rng];
  }

  // Find bounds of existing world
  let minX = Infinity, maxX = -Infinity;
  let minY = Infinity, maxY = -Infinity;
  for (const tile of existingTiles) {
    if (tile.x < minX) minX = tile.x;
    if (tile.x > maxX) maxX = tile.x;
    if (tile.y < minY) minY = tile.y;
    if (tile.y > maxY) maxY = tile.y;
  }

  // Try random locations beyond the world bounds + min distance
  let currentRng = rng;
  for (let attempt = 0; attempt < 100; attempt++) {
    const [angle, rng1] = nextFloat(currentRng);
    currentRng = rng1;

    const [distMult, rng2] = nextFloat(currentRng);
    currentRng = rng2;

    const worldRadius = Math.max(maxX - minX, maxY - minY) / 2;
    const spawnDist = MIN_DISTANCE + worldRadius * 0.5 + distMult * worldRadius * 0.5;

    const centerX = Math.round(
      (minX + maxX) / 2 + Math.cos(angle * Math.PI * 2) * spawnDist
    );
    const centerY = Math.round(
      (minY + maxY) / 2 + Math.sin(angle * Math.PI * 2) * spawnDist
    );

    // Check minimum distance from all existing tiles
    let tooClose = false;
    for (const tile of existingTiles) {
      if (chebyshevDistance({ x: centerX, y: centerY }, tile) < MIN_DISTANCE) {
        tooClose = true;
        break;
      }
    }

    if (!tooClose) {
      return [{ x: centerX, y: centerY }, currentRng];
    }
  }

  // Fallback: place far away
  const fallbackX = maxX + MIN_DISTANCE + 30;
  const fallbackY = maxY + MIN_DISTANCE + 30;
  return [{ x: fallbackX, y: fallbackY }, currentRng];
}

// ─── Step 3.5: World Contraction ───

export interface TileWithAge extends TileData {
  createdTick: number;
  continentId: number;
}

export interface ContinentInfo {
  id: number;
  tileCount: number;
  isOrigin: boolean;
}

/**
 * Select tiles for contraction. Priority:
 * 1. Small distant islands sink first
 * 2. Newest outermost (coastal) tiles of non-origin continents
 * 3. Origin island tiles last
 */
export function selectTilesForContraction(
  tiles: TileWithAge[],
  continents: ContinentInfo[],
  targetRemoval: number
): TileWithAge[] {
  const selected: TileWithAge[] = [];

  // Build tile set for coastline detection
  const tileSet = new Set<string>();
  for (const t of tiles) tileSet.add(`${t.x},${t.y}`);

  // Group tiles by continent
  const byCont = new Map<number, TileWithAge[]>();
  for (const t of tiles) {
    const arr = byCont.get(t.continentId) || [];
    arr.push(t);
    byCont.set(t.continentId, arr);
  }

  // Sort continents: small non-origin first, origin last
  const sortedContinents = [...continents].sort((a, b) => {
    if (a.isOrigin !== b.isOrigin) return a.isOrigin ? 1 : -1;
    return a.tileCount - b.tileCount;
  });

  for (const continent of sortedContinents) {
    if (selected.length >= targetRemoval) break;

    const contTiles = byCont.get(continent.id) || [];

    // Find coastal tiles of this continent
    const coastal = contTiles.filter((t) => isCoastal(t, tileSet));

    // Sort coastal tiles by createdTick descending (newest first)
    coastal.sort((a, b) => b.createdTick - a.createdTick);

    for (const tile of coastal) {
      if (selected.length >= targetRemoval) break;
      selected.push(tile);
    }
  }

  return selected;
}

function isCoastal(tile: TileData, tileSet: Set<string>): boolean {
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (dx === 0 && dy === 0) continue;
      if (!tileSet.has(`${tile.x + dx},${tile.y + dy}`)) {
        return true;
      }
    }
  }
  return false;
}

// ─── Step 3.6: Shallow Water ───

/**
 * Find water positions between landmasses that are ≤10 tiles apart.
 * These positions should become shallow water.
 */
export function findShallowWaterCandidates(
  tiles: TileData[]
): Position[] {
  const MAX_GAP = 10;
  const tileSet = new Set<string>();
  for (const t of tiles) tileSet.add(`${t.x},${t.y}`);

  // Find bounds
  let minX = Infinity, maxX = -Infinity;
  let minY = Infinity, maxY = -Infinity;
  for (const t of tiles) {
    if (t.x < minX) minX = t.x;
    if (t.x > maxX) maxX = t.x;
    if (t.y < minY) minY = t.y;
    if (t.y > maxY) maxY = t.y;
  }

  const candidates: Position[] = [];
  const candidateSet = new Set<string>();

  // For each empty position, check if it's between two land tiles within MAX_GAP
  // We scan horizontal and vertical lines for efficiency
  for (let y = minY - 1; y <= maxY + 1; y++) {
    scanLine(y, minX - 1, maxX + 1, true);
  }
  for (let x = minX - 1; x <= maxX + 1; x++) {
    scanLine(x, minY - 1, maxY + 1, false);
  }

  function scanLine(
    fixed: number,
    start: number,
    end: number,
    horizontal: boolean
  ) {
    let lastLandPos = -Infinity;

    for (let v = start; v <= end; v++) {
      const x = horizontal ? v : fixed;
      const y = horizontal ? fixed : v;
      const key = `${x},${y}`;

      if (tileSet.has(key)) {
        // Found land — check if gap from last land is ≤ MAX_GAP
        const gap = v - lastLandPos - 1;
        if (gap > 0 && gap <= MAX_GAP && lastLandPos > -Infinity) {
          // Mark all positions in the gap as shallow water candidates
          for (let g = lastLandPos + 1; g < v; g++) {
            const gx = horizontal ? g : fixed;
            const gy = horizontal ? fixed : g;
            const gKey = `${gx},${gy}`;
            if (!tileSet.has(gKey) && !candidateSet.has(gKey)) {
              candidates.push({ x: gx, y: gy });
              candidateSet.add(gKey);
            }
          }
        }
        lastLandPos = v;
      }
    }
  }

  return candidates;
}

// ─── Step 3.7: Density Calculation ───

export function calculateDensity(
  agentCount: number,
  habitableTileCount: number
): number {
  if (habitableTileCount === 0) return 0;
  return agentCount / habitableTileCount;
}

export function shouldExpand(density: number): boolean {
  return density > 0.02;
}

export function shouldContract(density: number): boolean {
  return density < 0.005;
}

export function selectExpansionType(rng: Rng): ['grow' | 'emerge', Rng] {
  const [roll, nextRng] = nextFloat(rng);
  return [roll < 0.8 ? 'grow' : 'emerge', nextRng];
}
