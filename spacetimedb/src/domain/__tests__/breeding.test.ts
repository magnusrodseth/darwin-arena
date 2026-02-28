import { describe, it, expect } from 'vitest';
import { canBreed, inheritGenes, calculateOffspringStats } from '../breeding';
import { createRng } from '../rng';
import type { GeneStats } from '../types';

describe('canBreed', () => {
  const agentA = { energy: 30, position: { x: 5, y: 5 } };
  const agentB = { energy: 30, position: { x: 6, y: 5 } };

  it('mutual adjacent agents with enough energy can breed', () => {
    expect(canBreed(agentA, agentB, true)).toBe(true);
  });

  it('non-mutual request fails', () => {
    expect(canBreed(agentA, agentB, false)).toBe(false);
  });

  it('agent A below energy threshold fails', () => {
    expect(
      canBreed({ energy: 29, position: { x: 5, y: 5 } }, agentB, true)
    ).toBe(false);
  });

  it('agent B below energy threshold fails', () => {
    expect(
      canBreed(agentA, { energy: 29, position: { x: 6, y: 5 } }, true)
    ).toBe(false);
  });

  it('non-adjacent agents fail', () => {
    expect(
      canBreed(agentA, { energy: 30, position: { x: 8, y: 5 } }, true)
    ).toBe(false);
  });

  it('same position fails (not adjacent)', () => {
    expect(
      canBreed(agentA, { energy: 30, position: { x: 5, y: 5 } }, true)
    ).toBe(false);
  });

  it('diagonal adjacent works', () => {
    expect(
      canBreed(agentA, { energy: 30, position: { x: 6, y: 6 } }, true)
    ).toBe(true);
  });

  it('both at exactly 30 energy can breed', () => {
    expect(
      canBreed(
        { energy: 30, position: { x: 0, y: 0 } },
        { energy: 30, position: { x: 1, y: 0 } },
        true
      )
    ).toBe(true);
  });
});

describe('inheritGenes', () => {
  const parentA: GeneStats = { strength: 5, speed: 5, vision: 5, charisma: 5 };
  const parentB: GeneStats = { strength: 8, speed: 8, vision: 8, charisma: 8 };

  it('returns valid gene stats', () => {
    const rng = createRng(42);
    const [genes] = inheritGenes(parentA, parentB, rng);
    expect(genes.strength).toBeGreaterThanOrEqual(1);
    expect(genes.strength).toBeLessThanOrEqual(10);
    expect(genes.speed).toBeGreaterThanOrEqual(1);
    expect(genes.speed).toBeLessThanOrEqual(10);
    expect(genes.vision).toBeGreaterThanOrEqual(1);
    expect(genes.vision).toBeLessThanOrEqual(10);
    expect(genes.charisma).toBeGreaterThanOrEqual(1);
    expect(genes.charisma).toBeLessThanOrEqual(10);
  });

  it('is deterministic with same seed', () => {
    const rng1 = createRng(42);
    const rng2 = createRng(42);
    const [genes1] = inheritGenes(parentA, parentB, rng1);
    const [genes2] = inheritGenes(parentA, parentB, rng2);
    expect(genes1).toEqual(genes2);
  });

  it('different seeds produce different results', () => {
    const rng1 = createRng(1);
    const rng2 = createRng(999);
    const [genes1] = inheritGenes(parentA, parentB, rng1);
    const [genes2] = inheritGenes(parentA, parentB, rng2);
    // With different seeds, at least one gene should differ (extremely likely)
    const allSame =
      genes1.strength === genes2.strength &&
      genes1.speed === genes2.speed &&
      genes1.vision === genes2.vision &&
      genes1.charisma === genes2.charisma;
    expect(allSame).toBe(false);
  });

  it('genes are inherited from parents (values come from parent A or B)', () => {
    // Run many iterations and verify all genes are either parent values or +-1 (mutation)
    let rng = createRng(1);
    for (let i = 0; i < 100; i++) {
      const [genes, nextRng] = inheritGenes(parentA, parentB, rng);
      // Each gene should be within [parentMin-1, parentMax+1] clamped to [1,10]
      expect(genes.strength).toBeGreaterThanOrEqual(4);
      expect(genes.strength).toBeLessThanOrEqual(9);
      rng = nextRng;
    }
  });

  it('mutation clamping at lower bound', () => {
    const lowParent: GeneStats = { strength: 1, speed: 1, vision: 1, charisma: 1 };
    let rng = createRng(1);
    for (let i = 0; i < 100; i++) {
      const [genes, nextRng] = inheritGenes(lowParent, lowParent, rng);
      expect(genes.strength).toBeGreaterThanOrEqual(1);
      expect(genes.speed).toBeGreaterThanOrEqual(1);
      expect(genes.vision).toBeGreaterThanOrEqual(1);
      expect(genes.charisma).toBeGreaterThanOrEqual(1);
      rng = nextRng;
    }
  });

  it('mutation clamping at upper bound', () => {
    const highParent: GeneStats = { strength: 10, speed: 10, vision: 10, charisma: 10 };
    let rng = createRng(1);
    for (let i = 0; i < 100; i++) {
      const [genes, nextRng] = inheritGenes(highParent, highParent, rng);
      expect(genes.strength).toBeLessThanOrEqual(10);
      expect(genes.speed).toBeLessThanOrEqual(10);
      expect(genes.vision).toBeLessThanOrEqual(10);
      expect(genes.charisma).toBeLessThanOrEqual(10);
      rng = nextRng;
    }
  });
});

describe('calculateOffspringStats', () => {
  it('offspring gets 40 energy, 50 health, max parent gen + 1', () => {
    const result = calculateOffspringStats(3, 5);
    expect(result).toEqual({ energy: 40, health: 50, generation: 6 });
  });

  it('same generation parents', () => {
    const result = calculateOffspringStats(2, 2);
    expect(result).toEqual({ energy: 40, health: 50, generation: 3 });
  });

  it('generation 0 parents', () => {
    const result = calculateOffspringStats(0, 0);
    expect(result).toEqual({ energy: 40, health: 50, generation: 1 });
  });

  it('asymmetric generations picks the higher', () => {
    const result = calculateOffspringStats(10, 1);
    expect(result).toEqual({ energy: 40, health: 50, generation: 11 });
  });
});
