import type { TickCtx, TickState } from './types';
import type { TileType } from '../domain/types';
import { updateAgent, tileKey } from './state';
import { resolveRest } from '../domain/rest';

export function resolveRests(ctx: TickCtx, state: TickState): void {
  const restActions = state.actionGroups['rest'] || [];

  for (const entry of restActions) {
    const a = state.agentById.get(entry.agentId.toString());
    if (!a) continue;

    const tileRow = state.tileByPos.get(tileKey(a.x, a.y));
    const tileType = tileRow ? (tileRow.tileType as TileType) : 'plains';

    const { newEnergy, newHealth } = resolveRest(a.energy, a.health, tileType);
    updateAgent(ctx, state, entry.agentId.toString(), {
      energy: newEnergy,
      health: newHealth,
    });
  }
}
