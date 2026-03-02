import type { Season } from './types';

const SEASON_LENGTH = 1000;
const YEAR_LENGTH = SEASON_LENGTH * 4;

const SEASON_ORDER: Season[] = ['spring', 'summer', 'autumn', 'winter'];

export function getSeason(tick: number): Season {
  const yearPhase = tick % YEAR_LENGTH;
  const seasonIndex = Math.floor(yearPhase / SEASON_LENGTH);
  return SEASON_ORDER[seasonIndex];
}

const FOOD_RESPAWN_MULTIPLIERS: Record<Season, number> = {
  spring: 0.8,
  summer: 1.5,
  autumn: 0.6,
  winter: 0.3,
};

export function getFoodRespawnMultiplier(season: Season): number {
  return FOOD_RESPAWN_MULTIPLIERS[season];
}

export function calculateFoodRespawnDelay(
  baseTicks: number,
  season: Season
): number {
  const multiplier = getFoodRespawnMultiplier(season);
  return Math.floor(baseTicks / multiplier);
}
