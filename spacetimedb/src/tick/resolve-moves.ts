import type { TickCtx, TickState } from './types';
import type { Direction, TileType } from '../domain/types';
import { updateAgent, tileKey } from './state';
import { resolveMove } from '../domain/movement';
import { getMovementCost } from '../domain/energy';
import { toChunk } from '../domain/spatial';

export function resolveMoves(ctx: TickCtx, state: TickState): void {
  const moveActions = state.actionGroups['move'] || [];

  for (const entry of moveActions) {
    const a = state.agentById.get(entry.agentId.toString());
    if (!a) continue;

    const direction = (entry.action as { action: string; direction: string })
      .direction as Direction;
    const newPos = resolveMove(
      { x: a.x, y: a.y },
      direction,
      a.speed,
      state.tileDatas
    );

    if (newPos.x !== a.x || newPos.y !== a.y) {
      const chunk = toChunk(newPos.x, newPos.y);
      const destTile = state.tileByPos.get(tileKey(newPos.x, newPos.y));
      const moveCost = destTile
        ? getMovementCost(destTile.tileType as TileType)
        : 1;

      updateAgent(ctx, state, a.id.toString(), {
        x: newPos.x,
        y: newPos.y,
        chunkX: chunk.chunkX,
        chunkY: chunk.chunkY,
        energy: a.energy - moveCost,
      });
    }
  }
}
