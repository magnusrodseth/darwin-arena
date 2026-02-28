import type { TickCtx, TickState } from './types';
import { updateAgent, tileKey } from './state';
import { applyPassiveDecay } from '../domain/energy';

export function applyPassiveEnergyDecay(
  ctx: TickCtx,
  state: TickState
): void {
  for (const [id, a] of state.agentById) {
    let newEnergy = applyPassiveDecay(a.energy);

    // Additional shallow water cost
    const tileRow = state.tileByPos.get(tileKey(a.x, a.y));
    if (tileRow && tileRow.tileType === 'shallow_water') {
      newEnergy -= 1;
    }

    if (newEnergy !== a.energy) {
      updateAgent(ctx, state, id, { energy: newEnergy });
    }
  }
}
