import type { Position, ChunkPosition, Direction } from './types';

export function toChunk(x: number, y: number): ChunkPosition {
  return {
    chunkX: Math.floor(x / 16),
    chunkY: Math.floor(y / 16),
  };
}

export function isAdjacent(a: Position, b: Position): boolean {
  const dx = Math.abs(a.x - b.x);
  const dy = Math.abs(a.y - b.y);
  return dx <= 1 && dy <= 1 && !(dx === 0 && dy === 0);
}

export function chebyshevDistance(a: Position, b: Position): number {
  return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
}

export function isWithinVision(
  observer: Position,
  target: Position,
  vision: number
): boolean {
  return chebyshevDistance(observer, target) <= vision;
}

const DIRECTION_DELTAS: Record<Direction, { dx: number; dy: number }> = {
  N: { dx: 0, dy: -1 },
  S: { dx: 0, dy: 1 },
  E: { dx: 1, dy: 0 },
  W: { dx: -1, dy: 0 },
  NE: { dx: 1, dy: -1 },
  NW: { dx: -1, dy: -1 },
  SE: { dx: 1, dy: 1 },
  SW: { dx: -1, dy: 1 },
};

export function getDirectionDelta(direction: Direction): {
  dx: number;
  dy: number;
} {
  return DIRECTION_DELTAS[direction];
}

export function applyDirection(
  pos: Position,
  direction: Direction,
  distance: number
): Position {
  const { dx, dy } = getDirectionDelta(direction);
  return {
    x: pos.x + dx * distance,
    y: pos.y + dy * distance,
  };
}
