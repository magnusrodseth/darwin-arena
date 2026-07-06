import { describe, it, expect } from 'vitest';
import {
  canBreed,
  inheritGenes,
  calculateOffspringStats,
  inheritPersonality,
} from '../breeding';
import { createRng } from '../rng';
import type { GeneStats, PersonalitySeed } from '../types';

describe('canBreed', () => {
  // Threshold is 45: above the 30-energy cost so parents survive breeding.
  const agentA = { energy: 45, position: { x: 5, y: 5 } };
  const agentB = { energy: 45, position: { x: 6, y: 5 } };

  it('mutual adjacent agents with enough energy can breed', () => {
    expect(canBreed(agentA, agentB, true)).toBe(true);
  });

  it('non-mutual request fails', () => {
    expect(canBreed(agentA, agentB, false)).toBe(false);
  });

  it('agent A below energy threshold fails', () => {
    expect(
      canBreed({ energy: 44, position: { x: 5, y: 5 } }, agentB, true)
    ).toBe(false);
  });

  it('agent B below energy threshold fails', () => {
    expect(
      canBreed(agentA, { energy: 44, position: { x: 6, y: 5 } }, true)
    ).toBe(false);
  });

  it('non-adjacent agents fail', () => {
    expect(
      canBreed(agentA, { energy: 45, position: { x: 8, y: 5 } }, true)
    ).toBe(false);
  });

  it('same position fails (not adjacent)', () => {
    expect(
      canBreed(agentA, { energy: 45, position: { x: 5, y: 5 } }, true)
    ).toBe(false);
  });

  it('diagonal adjacent works', () => {
    expect(
      canBreed(agentA, { energy: 45, position: { x: 6, y: 6 } }, true)
    ).toBe(true);
  });

  it('at exactly the threshold both can breed and survive the cost', () => {
    expect(
      canBreed(
        { energy: 45, position: { x: 0, y: 0 } },
        { energy: 45, position: { x: 1, y: 0 } },
        true
      )
    ).toBe(true);
  });

  it('at the old 30-energy threshold breeding is refused (would be suicide)', () => {
    expect(
      canBreed(
        { energy: 30, position: { x: 0, y: 0 } },
        { energy: 30, position: { x: 1, y: 0 } },
        true
      )
    ).toBe(false);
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

describe('inheritPersonality', () => {
  const parentA: PersonalitySeed = {
    temperament: { aggression: 3, trust: -1, curiosity: 2, generosity: 0, sociability: 1 },
    primaryValue: 'survival',
    secondaryValue: 'legacy',
    drive: 'wanderlust',
  };
  const parentB: PersonalitySeed = {
    temperament: { aggression: -1, trust: 3, curiosity: -2, generosity: 2, sociability: -1 },
    primaryValue: 'dominance',
    secondaryValue: 'community',
    drive: 'nesting',
  };

  it('temperament is approximately averaged from parents', () => {
    // Over many samples, the average should be near the parent average
    const samples = 100;
    let aggrSum = 0;
    for (let i = 0; i < samples; i++) {
      const rng = createRng(i * 123);
      const [child] = inheritPersonality(parentA, parentB, 'plains', rng);
      aggrSum += child.temperament.aggression;
    }
    const mean = aggrSum / samples;
    // Parent avg aggression = (3 + -1) / 2 = 1. With ±1 drift, expect roughly 1 ±1
    expect(mean).toBeGreaterThan(-1);
    expect(mean).toBeLessThan(3);
  });

  it('temperament values are clamped to [-3, +3]', () => {
    let rng = createRng(42);
    for (let i = 0; i < 50; i++) {
      const [child, nextRng] = inheritPersonality(parentA, parentB, 'plains', rng);
      rng = nextRng;
      expect(child.temperament.aggression).toBeGreaterThanOrEqual(-3);
      expect(child.temperament.aggression).toBeLessThanOrEqual(3);
      expect(child.temperament.trust).toBeGreaterThanOrEqual(-3);
      expect(child.temperament.trust).toBeLessThanOrEqual(3);
    }
  });

  it('values are inherited from parents (one from each)', () => {
    const rng = createRng(42);
    const [child] = inheritPersonality(parentA, parentB, 'plains', rng);
    const parentValues = ['survival', 'legacy', 'dominance', 'community'];
    // At least one of child's values should come from parents (unless mutation)
    const fromParent =
      parentValues.includes(child.primaryValue) ||
      parentValues.includes(child.secondaryValue);
    expect(fromParent).toBe(true);
  });

  it('value mutation occurs ~10% of the time (with fixed seed)', () => {
    let mutationCount = 0;
    const samples = 200;
    const parentValues = new Set(['survival', 'legacy', 'dominance', 'community']);
    for (let i = 0; i < samples; i++) {
      const rng = createRng(i * 31);
      const [child] = inheritPersonality(parentA, parentB, 'plains', rng);
      if (
        !parentValues.has(child.primaryValue) ||
        !parentValues.has(child.secondaryValue)
      ) {
        mutationCount++;
      }
    }
    // Expect roughly 10% mutation (be lenient: 2-30%)
    const rate = mutationCount / samples;
    expect(rate).toBeGreaterThan(0.02);
    expect(rate).toBeLessThan(0.3);
  });

  it('drive inheritance is 50/50 from parents (with fixed seed)', () => {
    let wanderlustCount = 0;
    let nestingCount = 0;
    const samples = 200;
    for (let i = 0; i < samples; i++) {
      const rng = createRng(i * 17);
      const [child] = inheritPersonality(parentA, parentB, 'plains', rng);
      if (child.drive === 'wanderlust') wanderlustCount++;
      if (child.drive === 'nesting') nestingCount++;
    }
    // Each parent's drive should appear roughly 40% (50% of 80% non-random)
    expect(wanderlustCount / samples).toBeGreaterThan(0.2);
    expect(nestingCount / samples).toBeGreaterThan(0.2);
  });

  it('drive has 20% chance of completely random (with fixed seed)', () => {
    let otherDriveCount = 0;
    const samples = 200;
    for (let i = 0; i < samples; i++) {
      const rng = createRng(i * 17);
      const [child] = inheritPersonality(parentA, parentB, 'plains', rng);
      if (child.drive !== 'wanderlust' && child.drive !== 'nesting') {
        otherDriveCount++;
      }
    }
    // Expect roughly 20% random drives (be lenient: 10-35%)
    const rate = otherDriveCount / samples;
    expect(rate).toBeGreaterThan(0.1);
    expect(rate).toBeLessThan(0.35);
  });

  it('biome modifier nudges temperament', () => {
    // Desert should nudge generosity down compared to forest
    const samples = 100;
    let desertGenSum = 0;
    let forestGenSum = 0;
    for (let i = 0; i < samples; i++) {
      const rng1 = createRng(i * 500);
      const rng2 = createRng(i * 500);
      const [desertChild] = inheritPersonality(parentA, parentB, 'desert', rng1);
      const [forestChild] = inheritPersonality(parentA, parentB, 'forest', rng2);
      desertGenSum += desertChild.temperament.generosity;
      forestGenSum += forestChild.temperament.generosity;
    }
    // Forest should average higher generosity than desert
    expect(forestGenSum / samples).toBeGreaterThan(desertGenSum / samples);
  });

  it('primary and secondary values are always different', () => {
    let rng = createRng(42);
    for (let i = 0; i < 50; i++) {
      const [child, nextRng] = inheritPersonality(parentA, parentB, 'plains', rng);
      rng = nextRng;
      expect(child.primaryValue).not.toBe(child.secondaryValue);
    }
  });
});
