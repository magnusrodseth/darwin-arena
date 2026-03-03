import type { TileType } from './types';

const REST_ENERGY_COST = 5;
const REST_HEALTH_GAIN = 3;
const HEALTH_CAP = 50;

export function resolveRest(
  energy: number,
  health: number,
  _tileType: TileType
): { newEnergy: number; newHealth: number } {
  if (energy < REST_ENERGY_COST) {
    return { newEnergy: energy, newHealth: health };
  }

  return {
    newEnergy: energy - REST_ENERGY_COST,
    newHealth: Math.min(health + REST_HEALTH_GAIN, HEALTH_CAP),
  };
}
