import { describe, it, expect } from 'vitest';
import { createRng, nextInt, nextFloat, nextBool } from '../rng';

describe('createRng', () => {
  it('same seed produces same sequence', () => {
    const rng1 = createRng(42);
    const rng2 = createRng(42);
    const [v1] = nextInt(rng1, 0, 100);
    const [v2] = nextInt(rng2, 0, 100);
    expect(v1).toBe(v2);
  });

  it('different seeds produce different values', () => {
    const rng1 = createRng(42);
    const rng2 = createRng(99);
    const [v1] = nextInt(rng1, 0, 1000);
    const [v2] = nextInt(rng2, 0, 1000);
    expect(v1).not.toBe(v2);
  });
});

describe('nextInt', () => {
  it('returns value within range', () => {
    let rng = createRng(1);
    for (let i = 0; i < 100; i++) {
      const [value, next] = nextInt(rng, 5, 15);
      expect(value).toBeGreaterThanOrEqual(5);
      expect(value).toBeLessThanOrEqual(15);
      rng = next;
    }
  });

  it('is deterministic across multiple calls', () => {
    let rng1 = createRng(42);
    let rng2 = createRng(42);
    for (let i = 0; i < 10; i++) {
      const [v1, next1] = nextInt(rng1, 0, 100);
      const [v2, next2] = nextInt(rng2, 0, 100);
      expect(v1).toBe(v2);
      rng1 = next1;
      rng2 = next2;
    }
  });
});

describe('nextFloat', () => {
  it('returns value in [0, 1)', () => {
    let rng = createRng(1);
    for (let i = 0; i < 100; i++) {
      const [value, next] = nextFloat(rng);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1.001); // Allow tiny float imprecision
      rng = next;
    }
  });
});

describe('nextBool', () => {
  it('probability 0 always returns false', () => {
    let rng = createRng(1);
    for (let i = 0; i < 50; i++) {
      const [value, next] = nextBool(rng, 0);
      expect(value).toBe(false);
      rng = next;
    }
  });

  it('probability 1 always returns true', () => {
    let rng = createRng(1);
    for (let i = 0; i < 50; i++) {
      const [value, next] = nextBool(rng, 1);
      expect(value).toBe(true);
      rng = next;
    }
  });
});
