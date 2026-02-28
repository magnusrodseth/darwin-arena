import { describe, it, expect } from 'vitest';
import {
  toChunk,
  isAdjacent,
  chebyshevDistance,
  isWithinVision,
  getDirectionDelta,
  applyDirection,
} from '../spatial';
import type { Position, Direction } from '../types';

describe('toChunk', () => {
  it('maps (0,0) to chunk (0,0)', () => {
    expect(toChunk(0, 0)).toEqual({ chunkX: 0, chunkY: 0 });
  });

  it('maps (15,15) to chunk (0,0)', () => {
    expect(toChunk(15, 15)).toEqual({ chunkX: 0, chunkY: 0 });
  });

  it('maps (16,0) to chunk (1,0)', () => {
    expect(toChunk(16, 0)).toEqual({ chunkX: 1, chunkY: 0 });
  });

  it('maps (-1,0) to chunk (-1,0)', () => {
    expect(toChunk(-1, 0)).toEqual({ chunkX: -1, chunkY: 0 });
  });

  it('maps (-16, -16) to chunk (-1, -1)', () => {
    expect(toChunk(-16, -16)).toEqual({ chunkX: -1, chunkY: -1 });
  });

  it('maps (-17, 0) to chunk (-2, 0)', () => {
    expect(toChunk(-17, 0)).toEqual({ chunkX: -2, chunkY: 0 });
  });
});

describe('isAdjacent', () => {
  const origin: Position = { x: 5, y: 5 };

  it('returns true for directly N', () => {
    expect(isAdjacent(origin, { x: 5, y: 4 })).toBe(true);
  });

  it('returns true for directly S', () => {
    expect(isAdjacent(origin, { x: 5, y: 6 })).toBe(true);
  });

  it('returns true for directly E', () => {
    expect(isAdjacent(origin, { x: 6, y: 5 })).toBe(true);
  });

  it('returns true for directly W', () => {
    expect(isAdjacent(origin, { x: 4, y: 5 })).toBe(true);
  });

  it('returns true for diagonal NE', () => {
    expect(isAdjacent(origin, { x: 6, y: 4 })).toBe(true);
  });

  it('returns false for same tile', () => {
    expect(isAdjacent(origin, { x: 5, y: 5 })).toBe(false);
  });

  it('returns false for 2 tiles away', () => {
    expect(isAdjacent(origin, { x: 7, y: 5 })).toBe(false);
  });
});

describe('chebyshevDistance', () => {
  it('returns 0 for same position', () => {
    expect(chebyshevDistance({ x: 0, y: 0 }, { x: 0, y: 0 })).toBe(0);
  });

  it('returns 1 for adjacent', () => {
    expect(chebyshevDistance({ x: 0, y: 0 }, { x: 1, y: 1 })).toBe(1);
  });

  it('returns max of dx and dy', () => {
    expect(chebyshevDistance({ x: 0, y: 0 }, { x: 3, y: 5 })).toBe(5);
  });

  it('handles negative coordinates', () => {
    expect(chebyshevDistance({ x: -2, y: -3 }, { x: 1, y: 2 })).toBe(5);
  });
});

describe('isWithinVision', () => {
  const observer: Position = { x: 10, y: 10 };

  it('returns true when target is at exact boundary', () => {
    expect(isWithinVision(observer, { x: 13, y: 10 }, 3)).toBe(true);
  });

  it('returns true when target is inside', () => {
    expect(isWithinVision(observer, { x: 11, y: 11 }, 3)).toBe(true);
  });

  it('returns false when target is outside', () => {
    expect(isWithinVision(observer, { x: 14, y: 10 }, 3)).toBe(false);
  });
});

describe('getDirectionDelta', () => {
  const directions: [Direction, { dx: number; dy: number }][] = [
    ['N', { dx: 0, dy: -1 }],
    ['S', { dx: 0, dy: 1 }],
    ['E', { dx: 1, dy: 0 }],
    ['W', { dx: -1, dy: 0 }],
    ['NE', { dx: 1, dy: -1 }],
    ['NW', { dx: -1, dy: -1 }],
    ['SE', { dx: 1, dy: 1 }],
    ['SW', { dx: -1, dy: 1 }],
  ];

  for (const [dir, expected] of directions) {
    it(`returns correct delta for ${dir}`, () => {
      expect(getDirectionDelta(dir)).toEqual(expected);
    });
  }
});

describe('applyDirection', () => {
  it('moves by 1 tile in direction', () => {
    expect(applyDirection({ x: 5, y: 5 }, 'N', 1)).toEqual({ x: 5, y: 4 });
  });

  it('moves by multiple tiles (speed)', () => {
    expect(applyDirection({ x: 5, y: 5 }, 'E', 3)).toEqual({ x: 8, y: 5 });
  });

  it('moves diagonally with speed', () => {
    expect(applyDirection({ x: 0, y: 0 }, 'SE', 2)).toEqual({ x: 2, y: 2 });
  });
});
