import type { Position, Direction, TileData, TileType } from './types';
import { getDirectionDelta } from './spatial';

export function isTraversable(_tileType: TileType): boolean {
  return true;
}

export function resolveMove(
  pos: Position,
  direction: Direction,
  speed: number,
  tiles: TileData[]
): Position {
  const { dx, dy } = getDirectionDelta(direction);
  let current = { ...pos };

  for (let step = 0; step < speed; step++) {
    const next: Position = { x: current.x + dx, y: current.y + dy };
    const tile = tiles.find((t) => t.x === next.x && t.y === next.y);

    if (!tile) {
      break;
    }

    if (!isTraversable(tile.tileType)) {
      break;
    }

    current = next;
  }

  return current;
}
