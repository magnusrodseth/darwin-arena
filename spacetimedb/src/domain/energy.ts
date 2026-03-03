import type { TileType } from './types';

const ENERGY_CAP = 100;
const HEALTH_REGEN_AMOUNT = 1;
const HEALTH_REGEN_ENERGY_THRESHOLD = 30;
const HEALTH_CAP = 50;

export function applyPassiveDecay(energy: number): number {
  return energy - 1;
}

export function getMovementCost(tileType: TileType): number {
  if (tileType === 'mountain' || tileType === 'shallow_water') return 2;
  return 1;
}

export function applyMovementCost(energy: number, tileType: TileType): number {
  return energy - getMovementCost(tileType);
}

export function applyAttackCost(energy: number): number {
  return energy - 3;
}

export function applySignalCost(energy: number): number {
  return energy - 2;
}

export function applyBreedCost(energy: number): number {
  return energy - 30;
}

export function applyGiftCost(energy: number, amount: number): number {
  return energy - amount;
}

export function addEnergy(energy: number, amount: number): number {
  return Math.min(energy + amount, ENERGY_CAP);
}

export function hasEnoughEnergy(energy: number, cost: number): boolean {
  return energy >= cost;
}

export function applyPassiveHealthRegen(energy: number, health: number): number {
  if (energy >= HEALTH_REGEN_ENERGY_THRESHOLD && health < HEALTH_CAP) {
    return Math.min(health + HEALTH_REGEN_AMOUNT, HEALTH_CAP);
  }
  return health;
}
