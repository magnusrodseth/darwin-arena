import type { TickCtx, TickState } from './types';
import { getDayNight } from '../domain/day-night';
import { getSeason } from '../domain/seasons';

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
    const seasonMessages: Record<string, string> = {
      spring: 'Spring has arrived. Food regrowth returns to normal.',
      summer: 'Summer is here. Food regrowth is doubled.',
      autumn: 'Autumn has come. Food regrowth returns to normal.',
      winter: 'Winter has begun. Food regrowth halved.',
    };
    ctx.db.cycleEvent.insert({
      id: 0n,
      tick: state.nextTick,
      cycleType: 'season',
      newValue: state.newSeason,
      message:
        seasonMessages[state.newSeason] ||
        `Season changed to ${state.newSeason}.`,
    });
  }
}
