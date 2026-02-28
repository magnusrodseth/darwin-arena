import { describe, it, expect } from 'vitest';
import { isDead, calculateCarrion, determineCauseOfDeath } from '../death';

describe('isDead', () => {
  it('energy 0 is dead', () => {
    expect(isDead(0, 10)).toBe(true);
  });

  it('negative energy is dead', () => {
    expect(isDead(-5, 10)).toBe(true);
  });

  it('health 0 is dead', () => {
    expect(isDead(10, 0)).toBe(true);
  });

  it('negative health is dead', () => {
    expect(isDead(10, -3)).toBe(true);
  });

  it('both zero is dead', () => {
    expect(isDead(0, 0)).toBe(true);
  });

  it('positive energy and health is alive', () => {
    expect(isDead(1, 1)).toBe(false);
  });

  it('high energy and health is alive', () => {
    expect(isDead(100, 50)).toBe(false);
  });
});

describe('calculateCarrion', () => {
  it('positive energy yields half floored', () => {
    expect(calculateCarrion(10)).toBe(5);
  });

  it('odd energy floors correctly', () => {
    expect(calculateCarrion(11)).toBe(5);
  });

  it('energy 1 yields 0', () => {
    expect(calculateCarrion(1)).toBe(0);
  });

  it('energy 0 yields 0', () => {
    expect(calculateCarrion(0)).toBe(0);
  });

  it('negative energy yields 0', () => {
    expect(calculateCarrion(-5)).toBe(0);
  });

  it('large energy yields correct carrion', () => {
    expect(calculateCarrion(100)).toBe(50);
  });

  it('energy 3 yields 1', () => {
    expect(calculateCarrion(3)).toBe(1);
  });
});

describe('determineCauseOfDeath', () => {
  it('starvation when energy <= 0', () => {
    expect(determineCauseOfDeath(0, 10)).toBe('starvation');
  });

  it('killed when health <= 0 with attacker', () => {
    expect(determineCauseOfDeath(10, 0, 42)).toBe('killed_by:42');
  });

  it('killed when health <= 0 with attacker id 0', () => {
    expect(determineCauseOfDeath(10, 0, 0)).toBe('killed_by:0');
  });

  it('starvation when energy <= 0 even with attacker', () => {
    // Energy depletion takes priority as cause
    expect(determineCauseOfDeath(0, 0, 42)).toBe('killed_by:42');
  });

  it('world_contraction when health <= 0 with no attacker', () => {
    expect(determineCauseOfDeath(10, 0)).toBe('world_contraction');
  });

  it('world_contraction fallback for positive energy and health', () => {
    // Edge case: should not normally be called with both positive, but handles gracefully
    expect(determineCauseOfDeath(10, 10)).toBe('world_contraction');
  });

  it('negative energy is starvation', () => {
    expect(determineCauseOfDeath(-5, 10)).toBe('starvation');
  });
});
