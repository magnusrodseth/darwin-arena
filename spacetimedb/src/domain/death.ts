import type { CauseOfDeath } from './types';

export function isDead(energy: number, health: number): boolean {
  return energy <= 0 || health <= 0;
}

export function calculateCarrion(energyAtDeath: number): number {
  if (energyAtDeath <= 0) return 0;
  return Math.floor(energyAtDeath * 0.5);
}

export function determineCauseOfDeath(
  energy: number,
  health: number,
  lastAttackerId?: number
): CauseOfDeath {
  if (health <= 0 && lastAttackerId !== undefined) {
    return `killed_by:${lastAttackerId}`;
  }
  if (energy <= 0) {
    return 'starvation';
  }
  return 'world_contraction';
}
