import type { TileType } from './types';

const REST_ENERGY_COST = 5;
const REST_HEALTH_GAIN = 3;
const CAVE_HEALTH_GAIN = 6;
const HEALTH_CAP = 50;

export function resolveRest(
  energy: number,
  health: number,
  tileType: TileType
): { newEnergy: number; newHealth: number } {
  if (energy < REST_ENERGY_COST) {
    return { newEnergy: energy, newHealth: health };
  }

  const healthGain = tileType === 'cave' ? CAVE_HEALTH_GAIN : REST_HEALTH_GAIN;
  return {
    newEnergy: energy - REST_ENERGY_COST,
    newHealth: Math.min(health + healthGain, HEALTH_CAP),
  };
}
