import { describe, it, expect } from 'vitest';
import { resolveMove, isTraversable } from '../movement';
import type { TileData } from '../types';

function makeTile(
  x: number,
  y: number,
  tileType: TileData['tileType'] = 'plains'
): TileData {
  return { x, y, tileType, foodAvailable: false, carrionEnergy: 0 };
}

describe('isTraversable', () => {
  it('plains is traversable', () => {
    expect(isTraversable('plains')).toBe(true);
  });

  it('forest is traversable', () => {
    expect(isTraversable('forest')).toBe(true);
  });

  it('mountain is traversable', () => {
    expect(isTraversable('mountain')).toBe(true);
  });

  it('mountain is traversable', () => {
    expect(isTraversable('mountain')).toBe(true);
  });

  it('desert is traversable', () => {
    expect(isTraversable('desert')).toBe(true);
  });

  it('shallow_water is traversable', () => {
    expect(isTraversable('shallow_water')).toBe(true);
  });
});

describe('resolveMove', () => {
  it('moves north by speed tiles', () => {
    const tiles = [
      makeTile(5, 4),
      makeTile(5, 3),
    ];
    const result = resolveMove({ x: 5, y: 5 }, 'N', 2, tiles);
    expect(result).toEqual({ x: 5, y: 3 });
  });

  it('moves south by speed tiles', () => {
    const tiles = [
      makeTile(5, 6),
      makeTile(5, 7),
    ];
    const result = resolveMove({ x: 5, y: 5 }, 'S', 2, tiles);
    expect(result).toEqual({ x: 5, y: 7 });
  });

  it('moves east by speed tiles', () => {
    const tiles = [
      makeTile(6, 5),
      makeTile(7, 5),
    ];
    const result = resolveMove({ x: 5, y: 5 }, 'E', 2, tiles);
    expect(result).toEqual({ x: 7, y: 5 });
  });

  it('stops at missing tile (water/edge of world)', () => {
    // Only one tile exists in the path, second step has no tile
    const tiles = [makeTile(5, 4)];
    const result = resolveMove({ x: 5, y: 5 }, 'N', 2, tiles);
    expect(result).toEqual({ x: 5, y: 4 });
  });

  it('does not move when first tile is missing', () => {
    const result = resolveMove({ x: 5, y: 5 }, 'N', 2, []);
    expect(result).toEqual({ x: 5, y: 5 });
  });

  it('partial movement stops at gap', () => {
    // Tile at (5,4) exists, but (5,3) does not, (5,2) does
    const tiles = [makeTile(5, 4), makeTile(5, 2)];
    const result = resolveMove({ x: 5, y: 5 }, 'N', 3, tiles);
    expect(result).toEqual({ x: 5, y: 4 });
  });

  it('diagonal movement works', () => {
    const tiles = [
      makeTile(6, 4),
      makeTile(7, 3),
    ];
    const result = resolveMove({ x: 5, y: 5 }, 'NE', 2, tiles);
    expect(result).toEqual({ x: 7, y: 3 });
  });

  it('speed 0 stays in place', () => {
    const tiles = [makeTile(5, 4)];
    const result = resolveMove({ x: 5, y: 5 }, 'N', 0, tiles);
    expect(result).toEqual({ x: 5, y: 5 });
  });
});
