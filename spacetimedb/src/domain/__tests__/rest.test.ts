import { describe, it, expect } from 'vitest';
import { resolveRest } from '../rest';

describe('resolveRest', () => {
  it('normal tile: costs 5 energy, heals 3 health', () => {
    const result = resolveRest(20, 30, 'plains');
    expect(result).toEqual({ newEnergy: 15, newHealth: 33 });
  });

  it('cave: costs 5 energy, heals 6 health', () => {
    const result = resolveRest(20, 30, 'cave');
    expect(result).toEqual({ newEnergy: 15, newHealth: 36 });
  });

  it('energy < 5: no change', () => {
    const result = resolveRest(4, 30, 'plains');
    expect(result).toEqual({ newEnergy: 4, newHealth: 30 });
  });

  it('exactly 5 energy: rest succeeds', () => {
    const result = resolveRest(5, 30, 'plains');
    expect(result).toEqual({ newEnergy: 0, newHealth: 33 });
  });

  it('health capped at 50', () => {
    const result = resolveRest(20, 48, 'plains');
    expect(result).toEqual({ newEnergy: 15, newHealth: 50 });
  });

  it('health capped at 50 in cave', () => {
    const result = resolveRest(20, 46, 'cave');
    expect(result).toEqual({ newEnergy: 15, newHealth: 50 });
  });

  it('health already at 50 stays at 50', () => {
    const result = resolveRest(20, 50, 'forest');
    expect(result).toEqual({ newEnergy: 15, newHealth: 50 });
  });

  it('forest tile uses normal healing', () => {
    const result = resolveRest(10, 20, 'forest');
    expect(result).toEqual({ newEnergy: 5, newHealth: 23 });
  });

  it('mountain tile uses normal healing', () => {
    const result = resolveRest(10, 20, 'mountain');
    expect(result).toEqual({ newEnergy: 5, newHealth: 23 });
  });

  it('zero energy: no change', () => {
    const result = resolveRest(0, 30, 'plains');
    expect(result).toEqual({ newEnergy: 0, newHealth: 30 });
  });
});
