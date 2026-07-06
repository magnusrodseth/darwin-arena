import type { TickCtx } from './types';

/**
 * Append a row to the persistent world_event log (the spectator "Recent
 * Events" feed). Keep the volume low: notable moments only. The log is
 * capped by pruneHistory.
 */
export function logWorldEvent(
  ctx: TickCtx,
  tick: bigint,
  eventType: string,
  message: string,
  opts?: {
    x?: number;
    y?: number;
    primaryAgentId?: bigint;
    secondaryAgentId?: bigint;
  }
): void {
  ctx.db.worldEvent.insert({
    id: 0n,
    tick,
    eventType,
    message,
    x: opts?.x,
    y: opts?.y,
    primaryAgentId: opts?.primaryAgentId,
    secondaryAgentId: opts?.secondaryAgentId,
  });
}
