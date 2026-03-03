import { describe, it, expect } from 'vitest';
import {
  applyPassiveDecay,
  applyMovementCost,
  applyAttackCost,
  applySignalCost,
  applyBreedCost,
  applyGiftCost,
  addEnergy,
  hasEnoughEnergy,
  getMovementCost,
} from '../energy';

describe('applyPassiveDecay', () => {
  it('reduces energy by 1', () => {
    expect(applyPassiveDecay(10)).toBe(9);
  });

  it('1 becomes 0', () => {
    expect(applyPassiveDecay(1)).toBe(0);
  });

  it('0 becomes -1 (death condition)', () => {
    expect(applyPassiveDecay(0)).toBe(-1);
  });
});

describe('getMovementCost', () => {
  it('plains costs 1', () => expect(getMovementCost('plains')).toBe(1));
  it('forest costs 1', () => expect(getMovementCost('forest')).toBe(1));
  it('mountain costs 2', () => expect(getMovementCost('mountain')).toBe(2));
  it('desert costs 1', () => expect(getMovementCost('desert')).toBe(1));
  it('mountain costs 2', () => expect(getMovementCost('mountain')).toBe(2));
  it('shallow_water costs 2', () =>
    expect(getMovementCost('shallow_water')).toBe(2));
});

describe('applyMovementCost', () => {
  it('plains: energy - 1', () => {
    expect(applyMovementCost(10, 'plains')).toBe(9);
  });

  it('mountain: energy - 2', () => {
    expect(applyMovementCost(10, 'mountain')).toBe(8);
  });

  it('shallow_water: energy - 2', () => {
    expect(applyMovementCost(10, 'shallow_water')).toBe(8);
  });
});

describe('applyAttackCost', () => {
  it('costs 3 energy', () => {
    expect(applyAttackCost(10)).toBe(7);
  });

  it('deducts even when energy < 3', () => {
    expect(applyAttackCost(2)).toBe(-1);
  });
});

describe('applySignalCost', () => {
  it('costs 2 energy', () => {
    expect(applySignalCost(10)).toBe(8);
  });
});

describe('applyBreedCost', () => {
  it('costs 30 energy', () => {
    expect(applyBreedCost(50)).toBe(20);
  });
});

describe('applyGiftCost', () => {
  it('costs the gifted amount', () => {
    expect(applyGiftCost(50, 10)).toBe(40);
  });
});

describe('addEnergy', () => {
  it('adds energy normally', () => {
    expect(addEnergy(50, 10)).toBe(60);
  });

  it('caps at 100', () => {
    expect(addEnergy(95, 10)).toBe(100);
  });

  it('already at 100 stays at 100', () => {
    expect(addEnergy(100, 5)).toBe(100);
  });
});

describe('hasEnoughEnergy', () => {
  it('returns true when energy >= cost', () => {
    expect(hasEnoughEnergy(10, 5)).toBe(true);
  });

  it('returns true when energy equals cost', () => {
    expect(hasEnoughEnergy(5, 5)).toBe(true);
  });

  it('returns false when energy < cost', () => {
    expect(hasEnoughEnergy(4, 5)).toBe(false);
  });
});
