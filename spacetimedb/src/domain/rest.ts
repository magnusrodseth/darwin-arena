import type { TileType } from './types';

// Kept low so resting is a viable recovery action: a resting agent pays this
// on top of the -1 passive decay, and regains health it can spend later.
const REST_ENERGY_COST = 2;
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
