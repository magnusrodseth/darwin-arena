import type { TickCtx, TickState } from './types';
import { getDayNight } from '../domain/day-night';
import { getSeason } from '../domain/seasons';
import { logWorldEvent } from './world-events';

export function updateDayNightCycle(ctx: TickCtx, state: TickState): void {
  const prevDayNight = state.worldState.dayNight;
  state.newDayNight = getDayNight(Number(state.nextTick));

  if (state.newDayNight !== prevDayNight) {
    ctx.db.cycleEvent.insert({
      id: 0n,
      tick: state.nextTick,
      cycleType: 'day_night',
      newValue: state.newDayNight,
      message:
        state.newDayNight === 'night' ? 'Night has fallen.' : 'Dawn breaks.',
    });
  }
}

export function updateSeasonCycle(ctx: TickCtx, state: TickState): void {
  const prevSeason = state.worldState.season;
  state.newSeason = getSeason(Number(state.nextTick));

  if (state.newSeason !== prevSeason) {
    // Wording matches the actual multipliers in domain/seasons.ts:
    // spring 0.8x, summer 1.5x, autumn 0.6x, winter 0.3x respawn speed.
    const seasonMessages: Record<string, string> = {
      spring: 'Spring has arrived. Food regrowth slows slightly.',
      summer: 'Summer is here. Food regrows 50% faster.',
      autumn: 'Autumn has come. Food regrowth slows noticeably.',
      winter: 'Winter has begun. Food regrows at a third of its normal pace.',
    };
    const message =
      seasonMessages[state.newSeason] ||
      `Season changed to ${state.newSeason}.`;
    ctx.db.cycleEvent.insert({
      id: 0n,
      tick: state.nextTick,
      cycleType: 'season',
      newValue: state.newSeason,
      message,
    });
    logWorldEvent(ctx, state.nextTick, 'season', message);
  }
}
