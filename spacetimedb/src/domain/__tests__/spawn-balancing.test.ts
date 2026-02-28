import { describe, it, expect } from 'vitest';
import { selectSpawnRegion, selectSpawnTile } from '../spawn-balancing';
import { createRng } from '../rng';
import type { TileData, Position } from '../types';

function makeTile(
  x: number,
  y: number,
  overrides: Partial<TileData> = {}
): TileData {
  return {
    x,
    y,
    tileType: 'plains',
    foodAvailable: false,
    carrionEnergy: 0,
    ...overrides,
  };
}

describe('selectSpawnRegion', () => {
  it('selects lowest density continent with >= 5 agents', () => {
    const continents = [
      { id: 1, agentCount: 10, tileCount: 100 }, // density 0.1
      { id: 2, agentCount: 5, tileCount: 100 },  // density 0.05
      { id: 3, agentCount: 20, tileCount: 100 },  // density 0.2
    ];
    expect(selectSpawnRegion(continents)).toBe(2);
  });

  it('excludes continents with < 5 agents', () => {
    const continents = [
      { id: 1, agentCount: 4, tileCount: 10 },   // excluded
      { id: 2, agentCount: 10, tileCount: 100 },  // density 0.1
      { id: 3, agentCount: 15, tileCount: 100 },  // density 0.15
    ];
    expect(selectSpawnRegion(continents)).toBe(2);
  });

  it('falls back to lowest density overall when no continent has >= 5 agents', () => {
    const continents = [
      { id: 1, agentCount: 3, tileCount: 100 },  // density 0.03
      { id: 2, agentCount: 4, tileCount: 50 },    // density 0.08
    ];
    expect(selectSpawnRegion(continents)).toBe(1);
  });

  it('returns -1 for empty continents', () => {
    expect(selectSpawnRegion([])).toBe(-1);
  });

  it('single continent with enough agents', () => {
    const continents = [{ id: 42, agentCount: 5, tileCount: 50 }];
    expect(selectSpawnRegion(continents)).toBe(42);
  });

  it('ties broken by first in array', () => {
    const continents = [
      { id: 1, agentCount: 10, tileCount: 100 },
      { id: 2, agentCount: 10, tileCount: 100 },
    ];
    expect(selectSpawnRegion(continents)).toBe(1);
  });
});

describe('selectSpawnTile', () => {
  it('selects habitable tile near food', () => {
    const tiles = [
      makeTile(5, 5, { tileType: 'forest' }),
      makeTile(6, 5, { tileType: 'plains' }),
    ];
    const rng = createRng(42);
    const [pos] = selectSpawnTile(tiles, [], rng);
    expect(pos).not.toBeNull();
    // Both tiles are valid candidates
    expect(pos!.x).toBeGreaterThanOrEqual(5);
    expect(pos!.x).toBeLessThanOrEqual(6);
    expect(pos!.y).toBe(5);
  });

  it('excludes water tiles', () => {
    const tiles = [
      makeTile(5, 5, { tileType: 'shallow_water' }),
      makeTile(6, 5, { tileType: 'forest' }),
    ];
    const rng = createRng(42);
    const [pos] = selectSpawnTile(tiles, [], rng);
    expect(pos).toEqual({ x: 6, y: 5 });
  });

  it('excludes overcrowded tiles', () => {
    const tiles = [
      makeTile(5, 5, { tileType: 'forest' }),
      makeTile(20, 20, { tileType: 'forest' }),
    ];
    // 3 agents near (5,5) - overcrowded
    const agentPositions: Position[] = [
      { x: 4, y: 5 },
      { x: 6, y: 5 },
      { x: 5, y: 4 },
    ];
    const rng = createRng(42);
    const [pos] = selectSpawnTile(tiles, agentPositions, rng);
    expect(pos).toEqual({ x: 20, y: 20 });
  });

  it('returns null when no candidates', () => {
    const tiles = [makeTile(5, 5, { tileType: 'shallow_water' })];
    const rng = createRng(42);
    const [pos] = selectSpawnTile(tiles, [], rng);
    expect(pos).toBeNull();
  });

  it('returns null for empty tiles', () => {
    const rng = createRng(42);
    const [pos] = selectSpawnTile([], [], rng);
    expect(pos).toBeNull();
  });

  it('is deterministic with same seed', () => {
    const tiles = Array.from({ length: 10 }, (_, i) =>
      makeTile(i, 0, { tileType: 'forest' })
    );
    const rng1 = createRng(42);
    const rng2 = createRng(42);
    const [pos1] = selectSpawnTile(tiles, [], rng1);
    const [pos2] = selectSpawnTile(tiles, [], rng2);
    expect(pos1).toEqual(pos2);
  });

  it('tiles near food are included', () => {
    // A plains tile with a forest tile within distance 3
    const tiles = [
      makeTile(0, 0, { tileType: 'plains' }),
      makeTile(2, 0, { tileType: 'forest' }),
    ];
    const rng = createRng(42);
    const [pos] = selectSpawnTile(tiles, [], rng);
    expect(pos).not.toBeNull();
  });

  it('isolated plains tile without food is excluded', () => {
    // A plains tile far from any food source
    const tiles = [
      makeTile(0, 0, { tileType: 'plains' }),
      makeTile(100, 100, { tileType: 'forest' }),
    ];
    const rng = createRng(42);
    const [pos] = selectSpawnTile(tiles, [], rng);
    // Only the forest tile should be a candidate (self-near-food)
    expect(pos).toEqual({ x: 100, y: 100 });
  });
});
