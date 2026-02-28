import { describe, it, expect } from 'vitest';
import { calculateDamage, applyDamage, canAttack } from '../combat';

describe('calculateDamage', () => {
  it('damage equals attacker strength', () => {
    expect(calculateDamage(5)).toBe(5);
  });

  it('zero strength deals zero damage', () => {
    expect(calculateDamage(0)).toBe(0);
  });

  it('high strength deals high damage', () => {
    expect(calculateDamage(20)).toBe(20);
  });
});

describe('applyDamage', () => {
  it('reduces health by damage', () => {
    expect(applyDamage(10, 5)).toBe(5);
  });

  it('health can go negative', () => {
    expect(applyDamage(3, 5)).toBe(-2);
  });

  it('zero damage leaves health unchanged', () => {
    expect(applyDamage(10, 0)).toBe(10);
  });

  it('exact damage zeroes health', () => {
    expect(applyDamage(5, 5)).toBe(0);
  });
});

describe('canAttack', () => {
  it('adjacent horizontally', () => {
    expect(canAttack({ x: 5, y: 5 }, { x: 6, y: 5 })).toBe(true);
  });

  it('adjacent vertically', () => {
    expect(canAttack({ x: 5, y: 5 }, { x: 5, y: 6 })).toBe(true);
  });

  it('adjacent diagonally', () => {
    expect(canAttack({ x: 5, y: 5 }, { x: 6, y: 6 })).toBe(true);
  });

  it('non-adjacent fails', () => {
    expect(canAttack({ x: 5, y: 5 }, { x: 7, y: 5 })).toBe(false);
  });

  it('same position fails', () => {
    expect(canAttack({ x: 5, y: 5 }, { x: 5, y: 5 })).toBe(false);
  });

  it('far away fails', () => {
    expect(canAttack({ x: 0, y: 0 }, { x: 10, y: 10 })).toBe(false);
  });
});
