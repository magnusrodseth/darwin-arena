import type { Position } from './types';
import { isAdjacent } from './spatial';

export function calculateDamage(attackerStrength: number): number {
  return attackerStrength;
}

export function applyDamage(health: number, damage: number): number {
  return health - damage;
}

export function canAttack(attacker: Position, target: Position): boolean {
  return isAdjacent(attacker, target);
}
