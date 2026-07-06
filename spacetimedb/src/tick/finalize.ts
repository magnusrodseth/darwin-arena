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

  // Re-read the row instead of spreading the tick-start snapshot, so writes
  // committed after the snapshot (e.g. registrations) are not clobbered.
  const fresh = ctx.db.worldState.id.find(0n) ?? state.worldState;

  ctx.db.worldState.id.update({
    ...fresh,
    currentTick: state.nextTick,
    dayNight: state.newDayNight,
    season: state.newSeason,
    // agentById tracks every insert/delete during the tick, so its size is
    // the authoritative living count (idempotent, unlike +births-deaths).
    totalAgentsAlive: state.agentById.size,
    totalAgentsEver: fresh.totalAgentsEver + BigInt(state.birthCount),
    rngSeed: BigInt(seedVal),
  });
}
