import type { DayNight } from './types';

const DAY_NIGHT_CYCLE_LENGTH = 200;
const DAY_LENGTH = 100;

export function getDayNight(tick: number): DayNight {
  const phase = tick % DAY_NIGHT_CYCLE_LENGTH;
  return phase < DAY_LENGTH ? 'day' : 'night';
}

export function getEffectiveVision(vision: number, dayNight: DayNight): number {
  if (dayNight === 'day') return vision;
  return Math.max(1, Math.floor(vision / 2));
}
