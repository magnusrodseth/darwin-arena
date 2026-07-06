import type { TickCtx, TickState } from './types';

const WORLD_EVENT_CAP = 500;
const DEAD_AGENT_CAP = 1500;
const PRUNE_INTERVAL_TICKS = 50;

/**
 * Keeps the persistent history tables bounded. Both are public tables pushed
 * to every subscriber, so unbounded growth degrades every client. Runs every
 * PRUNE_INTERVAL_TICKS; deletes oldest rows beyond the caps.
 */
export function pruneHistory(ctx: TickCtx, state: TickState): void {
  if (Number(state.nextTick) % PRUNE_INTERVAL_TICKS !== 0) return;

  const events = [...ctx.db.worldEvent.iter()];
  if (events.length > WORLD_EVENT_CAP) {
    events.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    const excess = events.length - WORLD_EVENT_CAP;
    for (let i = 0; i < excess; i++) {
      ctx.db.worldEvent.id.delete(events[i].id);
    }
  }

  const dead = [...ctx.db.deadAgent.iter()];
  if (dead.length > DEAD_AGENT_CAP) {
    dead.sort((a, b) =>
      a.deathTick < b.deathTick ? -1 : a.deathTick > b.deathTick ? 1 : 0
    );
    const excess = dead.length - DEAD_AGENT_CAP;
    for (let i = 0; i < excess; i++) {
      ctx.db.deadAgent.id.delete(dead[i].id);
    }
  }
}
