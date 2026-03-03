import type { TickCtx, TickState } from './types';
import { updateAgent, tileKey } from './state';
import { applyPassiveDecay, applyPassiveHealthRegen } from '../domain/energy';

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

    const newHealth = applyPassiveHealthRegen(newEnergy, a.health);

    if (newEnergy !== a.energy || newHealth !== a.health) {
      updateAgent(ctx, state, id, { energy: newEnergy, health: newHealth });
    }
  }
}
