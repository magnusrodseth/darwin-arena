import { describe, it, expect } from 'vitest';
import { resolveRest } from '../rest';

describe('resolveRest', () => {
  it('normal tile: costs 2 energy, heals 3 health', () => {
    const result = resolveRest(20, 30, 'plains');
    expect(result).toEqual({ newEnergy: 18, newHealth: 33 });
  });

  it('energy < 2: no change', () => {
    const result = resolveRest(1, 30, 'plains');
    expect(result).toEqual({ newEnergy: 1, newHealth: 30 });
  });

  it('exactly 2 energy: rest succeeds', () => {
    const result = resolveRest(2, 30, 'plains');
    expect(result).toEqual({ newEnergy: 0, newHealth: 33 });
  });

  it('health capped at 50', () => {
    const result = resolveRest(20, 48, 'plains');
    expect(result).toEqual({ newEnergy: 18, newHealth: 50 });
  });

  it('health already at 50 stays at 50', () => {
    const result = resolveRest(20, 50, 'forest');
    expect(result).toEqual({ newEnergy: 18, newHealth: 50 });
  });

  it('forest tile uses normal healing', () => {
    const result = resolveRest(10, 20, 'forest');
    expect(result).toEqual({ newEnergy: 8, newHealth: 23 });
  });

  it('mountain tile uses normal healing', () => {
    const result = resolveRest(10, 20, 'mountain');
    expect(result).toEqual({ newEnergy: 8, newHealth: 23 });
  });

  it('zero energy: no change', () => {
    const result = resolveRest(0, 30, 'plains');
    expect(result).toEqual({ newEnergy: 0, newHealth: 30 });
  });
});
