import type { TickCtx, TickState } from './types';
import { nextInt } from '../domain/rng';

export function clearPendingActions(ctx: TickCtx, state: TickState): void {
  for (const [id, a] of state.agentById) {
    if (a.pendingAction) {
      const updated = { ...a, pendingAction: undefined };
      ctx.db.agent.id.update(updated);
      state.agentById.set(id, updated);
    }
  }
}

export function finalizeWorldState(ctx: TickCtx, state: TickState): void {
  const [seedVal] = nextInt(state.rng.value, 0, 2147483647);

  ctx.db.worldState.id.update({
    ...state.worldState,
    currentTick: state.nextTick,
    dayNight: state.newDayNight,
    season: state.newSeason,
    totalAgentsAlive:
      state.worldState.totalAgentsAlive + state.birthCount - state.deathCount,
    rngSeed: BigInt(seedVal),
  });
}
