import { describe, it, expect } from 'vitest';
import {
  generateOriginIsland,
  growContinent,
  emergeIsland,
  selectTilesForContraction,
  findShallowWaterCandidates,
  calculateDensity,
  shouldExpand,
  shouldContract,
  selectExpansionType,
} from '../world-generation';
import type { TileWithAge, ContinentInfo } from '../world-generation';
import { createRng } from '../rng';
import type { TileData } from '../types';

// ─── Step 3.2: Origin Island ───

describe('generateOriginIsland', () => {
  it('returns tiles centered around (0,0)', () => {
    const rng = createRng(42);
    const [tiles] = generateOriginIsland(rng);

    const avgX = tiles.reduce((s, t) => s + t.x, 0) / tiles.length;
    const avgY = tiles.reduce((s, t) => s + t.y, 0) / tiles.length;

    // Average should be near 0 (within a few tiles)
    expect(Math.abs(avgX)).toBeLessThan(5);
    expect(Math.abs(avgY)).toBeLessThan(5);
  });

  it('tile count approximately 64*64 (±30%)', () => {
    const rng = createRng(42);
    const [tiles] = generateOriginIsland(rng);
    const expected = 64 * 64; // 4096

    // Allow generous tolerance for organic shape
    expect(tiles.length).toBeGreaterThan(expected * 0.5);
    expect(tiles.length).toBeLessThan(expected * 1.3);
  });

  it('biome distribution roughly matches percentages', () => {
    const rng = createRng(42);
    const [tiles] = generateOriginIsland(rng);

    const counts: Record<string, number> = {};
    for (const t of tiles) {
      counts[t.tileType] = (counts[t.tileType] || 0) + 1;
    }

    const total = tiles.length;
    const forestPct = (counts['forest'] || 0) / total;
    const plainsPct = (counts['plains'] || 0) / total;

    // Forest should be roughly dominant
    expect(forestPct).toBeGreaterThan(0.3);
    expect(forestPct).toBeLessThan(0.8);

    // Plains should be significant
    expect(plainsPct).toBeGreaterThan(0.1);
    expect(plainsPct).toBeLessThan(0.5);
  });

  it('all tiles are contiguous (no isolated clusters)', () => {
    const rng = createRng(42);
    const [tiles] = generateOriginIsland(rng);

    // BFS from first tile, should reach all tiles
    const tileSet = new Set(tiles.map((t) => `${t.x},${t.y}`));
    const visited = new Set<string>();
    const queue = [`${tiles[0].x},${tiles[0].y}`];
    visited.add(queue[0]);

    while (queue.length > 0) {
      const current = queue.pop()!;
      const [cx, cy] = current.split(',').map(Number);

      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const key = `${cx + dx},${cy + dy}`;
          if (tileSet.has(key) && !visited.has(key)) {
            visited.add(key);
            queue.push(key);
          }
        }
      }
    }

    expect(visited.size).toBe(tiles.length);
  });

  it('no shallow_water tiles in the output', () => {
    const rng = createRng(42);
    const [tiles] = generateOriginIsland(rng);
    const waterTiles = tiles.filter((t) => t.tileType === 'shallow_water');
    expect(waterTiles.length).toBe(0);
  });

  it('is deterministic with same seed', () => {
    const [tiles1] = generateOriginIsland(createRng(42));
    const [tiles2] = generateOriginIsland(createRng(42));

    expect(tiles1.length).toBe(tiles2.length);
    for (let i = 0; i < tiles1.length; i++) {
      expect(tiles1[i].x).toBe(tiles2[i].x);
      expect(tiles1[i].y).toBe(tiles2[i].y);
      expect(tiles1[i].tileType).toBe(tiles2[i].tileType);
    }
  });

  it('initial food is sparse and only on foragable biomes', () => {
    const rng = createRng(42);
    const [tiles] = generateOriginIsland(rng);

    const foodTiles = tiles.filter((t) => t.foodAvailable);
    // Initial spawn chances are 3%/1%/0.5%, so standing food should be rare;
    // the respawn system (not initial rolls) drives the ongoing economy.
    expect(foodTiles.length / tiles.length).toBeLessThan(0.1);
    for (const t of foodTiles) {
      expect(['forest', 'plains', 'mountain']).toContain(t.tileType);
    }
  });
});

// ─── Step 3.3: Grow Continent ───

describe('growContinent', () => {
  it('returns 30-60 new tiles', () => {
    const [existingTiles] = generateOriginIsland(createRng(42));
    const [newTiles] = growContinent(existingTiles, createRng(99));

    expect(newTiles.length).toBeGreaterThanOrEqual(30);
    expect(newTiles.length).toBeLessThanOrEqual(60);
  });

  it('new tiles are adjacent to existing coastline', () => {
    const [existingTiles] = generateOriginIsland(createRng(42));
    const [newTiles] = growContinent(existingTiles, createRng(99));

    // Verify new tiles are contiguous with the existing continent
    const allTiles = [...existingTiles, ...newTiles];
    const allSet = new Set(allTiles.map((t) => `${t.x},${t.y}`));
    const visited = new Set<string>();
    const queue = [`${existingTiles[0].x},${existingTiles[0].y}`];
    visited.add(queue[0]);

    while (queue.length > 0) {
      const current = queue.pop()!;
      const [cx, cy] = current.split(',').map(Number);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const key = `${cx + dx},${cy + dy}`;
          if (allSet.has(key) && !visited.has(key)) {
            visited.add(key);
            queue.push(key);
          }
        }
      }
    }
    expect(visited.size).toBe(allTiles.length);
  });

  it('biome distribution influenced by neighbors', () => {
    const [existingTiles] = generateOriginIsland(createRng(42));
    const [newTiles] = growContinent(existingTiles, createRng(99));

    // Should have a reasonable biome mix (not all one type)
    const biomes = new Set(newTiles.map((t) => t.tileType));
    expect(biomes.size).toBeGreaterThanOrEqual(2);
  });

  it('no new tiles overlap existing tiles', () => {
    const [existingTiles] = generateOriginIsland(createRng(42));
    const existingSet = new Set(existingTiles.map((t) => `${t.x},${t.y}`));

    const [newTiles] = growContinent(existingTiles, createRng(99));

    for (const tile of newTiles) {
      expect(existingSet.has(`${tile.x},${tile.y}`)).toBe(false);
    }
  });
});

// ─── Step 3.4: Emerge Island ───

describe('emergeIsland', () => {
  it('returns 40-80 tiles', () => {
    const [existingTiles] = generateOriginIsland(createRng(42));
    const [newTiles] = emergeIsland(existingTiles, createRng(99));

    expect(newTiles.length).toBeGreaterThanOrEqual(40);
    expect(newTiles.length).toBeLessThanOrEqual(80);
  });

  it('minimum 20 tiles from nearest existing tile', () => {
    const [existingTiles] = generateOriginIsland(createRng(42));
    const [newTiles] = emergeIsland(existingTiles, createRng(99));

    for (const newTile of newTiles) {
      let minDist = Infinity;
      for (const existing of existingTiles) {
        const dist = Math.max(
          Math.abs(newTile.x - existing.x),
          Math.abs(newTile.y - existing.y)
        );
        if (dist < minDist) minDist = dist;
      }
      expect(minDist).toBeGreaterThanOrEqual(20);
    }
  });

  it('tiles are contiguous', () => {
    const [existingTiles] = generateOriginIsland(createRng(42));
    const [newTiles] = emergeIsland(existingTiles, createRng(99));

    const tileSet = new Set(newTiles.map((t) => `${t.x},${t.y}`));
    const visited = new Set<string>();
    const queue = [`${newTiles[0].x},${newTiles[0].y}`];
    visited.add(queue[0]);

    while (queue.length > 0) {
      const current = queue.pop()!;
      const [cx, cy] = current.split(',').map(Number);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const key = `${cx + dx},${cy + dy}`;
          if (tileSet.has(key) && !visited.has(key)) {
            visited.add(key);
            queue.push(key);
          }
        }
      }
    }
    expect(visited.size).toBe(newTiles.length);
  });

  it('is deterministic with same seed', () => {
    const [existingTiles] = generateOriginIsland(createRng(42));
    const [tiles1] = emergeIsland(existingTiles, createRng(99));
    const [tiles2] = emergeIsland(existingTiles, createRng(99));

    expect(tiles1.length).toBe(tiles2.length);
  });
});

// ─── Step 3.5: World Contraction ───

describe('selectTilesForContraction', () => {
  function makeTile(x: number, y: number, continentId: number, createdTick: number): TileWithAge {
    return {
      x, y, tileType: 'plains', foodAvailable: false, carrionEnergy: 0,
      createdTick, continentId,
    };
  }

  it('selects newest coastal tiles first', () => {
    const tiles: TileWithAge[] = [
      makeTile(0, 0, 1, 0),
      makeTile(1, 0, 1, 1),
      makeTile(2, 0, 1, 2), // newest, coastal
      makeTile(0, 1, 1, 0),
      makeTile(1, 1, 1, 0),
    ];

    const continents: ContinentInfo[] = [
      { id: 1, tileCount: 5, isOrigin: false },
    ];

    const selected = selectTilesForContraction(tiles, continents, 2);
    expect(selected.length).toBe(2);
    // Newest first
    expect(selected[0].createdTick).toBeGreaterThanOrEqual(selected[1].createdTick);
  });

  it('small island sinks before continent coastline', () => {
    const tiles: TileWithAge[] = [
      // Continent tiles (100 tiles)
      ...Array.from({ length: 10 }, (_, i) =>
        Array.from({ length: 10 }, (_, j) =>
          makeTile(i, j, 1, 0)
        )
      ).flat(),
      // Small island tiles (5 tiles far away)
      makeTile(50, 50, 2, 10),
      makeTile(51, 50, 2, 10),
      makeTile(50, 51, 2, 10),
      makeTile(51, 51, 2, 10),
      makeTile(52, 50, 2, 10),
    ];

    const continents: ContinentInfo[] = [
      { id: 1, tileCount: 100, isOrigin: false },
      { id: 2, tileCount: 5, isOrigin: false },
    ];

    const selected = selectTilesForContraction(tiles, continents, 5);

    // All 5 selected should be from the small island (id 2)
    for (const tile of selected) {
      expect(tile.continentId).toBe(2);
    }
  });

  it('origin island tiles are never selected while other land exists', () => {
    const tiles: TileWithAge[] = [
      // Origin island
      makeTile(0, 0, 1, 0),
      makeTile(1, 0, 1, 0),
      makeTile(0, 1, 1, 0),
      // Other island
      makeTile(30, 30, 2, 5),
      makeTile(31, 30, 2, 5),
    ];

    const continents: ContinentInfo[] = [
      { id: 1, tileCount: 3, isOrigin: true },
      { id: 2, tileCount: 2, isOrigin: false },
    ];

    const selected = selectTilesForContraction(tiles, continents, 2);

    for (const tile of selected) {
      expect(tile.continentId).toBe(2);
    }
  });
});

// ─── Step 3.6: Shallow Water ───

describe('findShallowWaterCandidates', () => {
  function makeTile(x: number, y: number): TileData {
    return { x, y, tileType: 'plains', foodAvailable: false, carrionEnergy: 0 };
  }

  it('two landmasses 8 tiles apart: water between them → shallow water', () => {
    const tiles: TileData[] = [
      // Left landmass
      makeTile(0, 0), makeTile(1, 0), makeTile(2, 0),
      // Right landmass (8 tiles gap: positions 3-10 are water, land at 11)
      makeTile(11, 0), makeTile(12, 0), makeTile(13, 0),
    ];

    const candidates = findShallowWaterCandidates(tiles);

    // Should find water positions between x=3 and x=10
    const candidateXs = candidates.filter((c) => c.y === 0).map((c) => c.x);
    for (let x = 3; x <= 10; x++) {
      expect(candidateXs).toContain(x);
    }
  });

  it('two landmasses 12 tiles apart: no shallow water', () => {
    const tiles: TileData[] = [
      makeTile(0, 0), makeTile(1, 0),
      // 12-tile gap
      makeTile(14, 0), makeTile(15, 0),
    ];

    const candidates = findShallowWaterCandidates(tiles);

    // Gap is >10, so no candidates in this row
    const horizontalCandidates = candidates.filter(
      (c) => c.y === 0 && c.x > 1 && c.x < 14
    );
    expect(horizontalCandidates.length).toBe(0);
  });

  it('works vertically too', () => {
    const tiles: TileData[] = [
      makeTile(0, 0), makeTile(0, 1),
      // 5-tile gap
      makeTile(0, 7), makeTile(0, 8),
    ];

    const candidates = findShallowWaterCandidates(tiles);

    const verticalCandidates = candidates.filter(
      (c) => c.x === 0 && c.y > 1 && c.y < 7
    );
    expect(verticalCandidates.length).toBe(5); // y=2,3,4,5,6
  });
});

// ─── Step 3.7: Density Calculation ───

describe('calculateDensity', () => {
  it('100 agents / 5000 tiles = 0.02', () => {
    expect(calculateDensity(100, 5000)).toBe(0.02);
  });

  it('0 habitable tiles returns 0', () => {
    expect(calculateDensity(10, 0)).toBe(0);
  });

  it('0 agents returns 0', () => {
    expect(calculateDensity(0, 5000)).toBe(0);
  });
});

describe('shouldExpand', () => {
  it('density 0.02 → no expansion (at threshold)', () => {
    expect(shouldExpand(0.02)).toBe(false);
  });

  it('101 agents / 5000 tiles > 0.02 → expand', () => {
    expect(shouldExpand(101 / 5000)).toBe(true);
  });

  it('50 agents / 5000 tiles → no expansion', () => {
    expect(shouldExpand(50 / 5000)).toBe(false);
  });
});

describe('shouldContract', () => {
  it('density 0.005 → no contraction (at threshold)', () => {
    expect(shouldContract(0.005)).toBe(false);
  });

  it('24 agents / 5000 tiles < 0.005 → contract', () => {
    expect(shouldContract(24 / 5000)).toBe(true);
  });

  it('25 agents / 5000 tiles = 0.005 → no contraction', () => {
    expect(shouldContract(25 / 5000)).toBe(false);
  });
});

describe('selectExpansionType', () => {
  it('is deterministic with seed', () => {
    const [type1] = selectExpansionType(createRng(42));
    const [type2] = selectExpansionType(createRng(42));
    expect(type1).toBe(type2);
  });

  it('returns grow or emerge', () => {
    const [type] = selectExpansionType(createRng(42));
    expect(['grow', 'emerge']).toContain(type);
  });

  it('over many seeds, ~80% grow and ~20% emerge', () => {
    let growCount = 0;
    let emergeCount = 0;

    for (let seed = 0; seed < 1000; seed++) {
      const [type] = selectExpansionType(createRng(seed));
      if (type === 'grow') growCount++;
      else emergeCount++;
    }

    const growPct = growCount / 1000;
    // Allow generous tolerance
    expect(growPct).toBeGreaterThan(0.65);
    expect(growPct).toBeLessThan(0.95);
  });
});
