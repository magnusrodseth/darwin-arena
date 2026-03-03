import { describe, it, expect } from 'vitest';
import { createRng } from '../rng';
import {
  generatePersonalitySeed,
  getBiomeBias,
  assembleMemoryPrompt,
} from '../personality';
import type { Temperament, Value, Drive, TileType } from '../types';

describe('getBiomeBias', () => {
  it('desert biases toward selfish and solitary', () => {
    const bias = getBiomeBias('desert');
    expect(bias.temperament.generosity).toBeLessThan(0);
    expect(bias.temperament.sociability).toBeLessThan(0);
  });

  it('forest biases toward social and generous', () => {
    const bias = getBiomeBias('forest');
    expect(bias.temperament.generosity).toBeGreaterThan(0);
    expect(bias.temperament.sociability).toBeGreaterThan(0);
  });

  it('mountain biases toward isolated and distrustful', () => {
    const bias = getBiomeBias('mountain');
    expect(bias.temperament.trust).toBeLessThan(0);
    expect(bias.temperament.sociability).toBeLessThan(0);
  });

  it('plains has neutral temperament bias', () => {
    const bias = getBiomeBias('plains');
    expect(bias.temperament.aggression).toBe(0);
    expect(bias.temperament.trust).toBe(0);
    expect(bias.temperament.curiosity).toBe(0);
    expect(bias.temperament.generosity).toBe(0);
    expect(bias.temperament.sociability).toBe(0);
  });

  it('mountain biases toward cautious and suspicious', () => {
    const bias = getBiomeBias('mountain');
    expect(bias.temperament.curiosity).toBeLessThan(0);
    expect(bias.temperament.trust).toBeLessThan(0);
  });

  it('shallow_water biases toward curious', () => {
    const bias = getBiomeBias('shallow_water');
    expect(bias.temperament.curiosity).toBeGreaterThan(0);
  });
});

describe('generatePersonalitySeed', () => {
  it('produces a valid personality seed', () => {
    const rng = createRng(42);
    const [seed] = generatePersonalitySeed('plains', rng);

    expect(seed.temperament.aggression).toBeGreaterThanOrEqual(-3);
    expect(seed.temperament.aggression).toBeLessThanOrEqual(3);
    expect(seed.temperament.trust).toBeGreaterThanOrEqual(-3);
    expect(seed.temperament.trust).toBeLessThanOrEqual(3);
    expect(seed.temperament.curiosity).toBeGreaterThanOrEqual(-3);
    expect(seed.temperament.curiosity).toBeLessThanOrEqual(3);
    expect(seed.temperament.generosity).toBeGreaterThanOrEqual(-3);
    expect(seed.temperament.generosity).toBeLessThanOrEqual(3);
    expect(seed.temperament.sociability).toBeGreaterThanOrEqual(-3);
    expect(seed.temperament.sociability).toBeLessThanOrEqual(3);

    const validValues: Value[] = [
      'survival',
      'legacy',
      'dominance',
      'knowledge',
      'community',
      'wealth',
      'glory',
    ];
    expect(validValues).toContain(seed.primaryValue);
    expect(validValues).toContain(seed.secondaryValue);
    expect(seed.primaryValue).not.toBe(seed.secondaryValue);

    const validDrives: Drive[] = [
      'wanderlust',
      'nesting',
      'stalking',
      'scavenging',
      'preaching',
      'mimicry',
    ];
    expect(validDrives).toContain(seed.drive);
  });

  it('same seed + same biome produces same personality', () => {
    const rng1 = createRng(42);
    const rng2 = createRng(42);
    const [seed1] = generatePersonalitySeed('forest', rng1);
    const [seed2] = generatePersonalitySeed('forest', rng2);

    expect(seed1).toEqual(seed2);
  });

  it('different biomes produce different average temperament distributions', () => {
    // Statistical test: generate many seeds per biome and compare means
    const sampleSize = 100;
    const biomes: TileType[] = ['desert', 'forest'];
    const results: Record<string, number[]> = {};

    for (const biome of biomes) {
      const generosityValues: number[] = [];
      for (let i = 0; i < sampleSize; i++) {
        const rng = createRng(i * 1000);
        const [seed] = generatePersonalitySeed(biome, rng);
        generosityValues.push(seed.temperament.generosity);
      }
      results[biome] = generosityValues;
    }

    const desertMean =
      results['desert'].reduce((a, b) => a + b, 0) / sampleSize;
    const forestMean =
      results['forest'].reduce((a, b) => a + b, 0) / sampleSize;

    // Forest should be more generous on average
    expect(forestMean).toBeGreaterThan(desertMean);
  });

  it('mountain spawn has no drive bias (uses default distribution)', () => {
    // Mountain has no driveBias, so all drives should appear roughly equally
    const driveCounts: Record<string, number> = {};
    const samples = 100;
    for (let i = 0; i < samples; i++) {
      const rng = createRng(i * 777);
      const [seed] = generatePersonalitySeed('mountain', rng);
      driveCounts[seed.drive] = (driveCounts[seed.drive] ?? 0) + 1;
    }
    // No single drive should dominate (< 50% of samples)
    for (const count of Object.values(driveCounts)) {
      expect(count / samples).toBeLessThan(0.5);
    }
  });
});

describe('assembleMemoryPrompt', () => {
  const baseAgent = {
    id: 7842n,
    name: 'TestAgent',
    generation: 4,
    temperament: {
      aggression: 2,
      trust: 3,
      curiosity: 2,
      generosity: 0,
      sociability: 1,
    } as Temperament,
    primaryValue: 'legacy' as Value,
    secondaryValue: 'community' as Value,
    drive: 'wanderlust' as Drive,
  };

  it('contains agent name and generation', () => {
    const prompt = assembleMemoryPrompt(baseAgent);
    expect(prompt).toContain('TestAgent');
    expect(prompt).toContain('generation');
  });

  it('contains all personality components', () => {
    const prompt = assembleMemoryPrompt(baseAgent);
    // Should mention temperament axes
    expect(prompt.toLowerCase()).toContain('aggress');
    expect(prompt.toLowerCase()).toContain('trust');
    expect(prompt.toLowerCase()).toContain('curious');
    // Should mention values
    expect(prompt.toLowerCase()).toContain('legacy');
    expect(prompt.toLowerCase()).toContain('community');
    // Should mention drive
    expect(prompt.toLowerCase()).toContain('wanderlust');
  });

  it('includes biome when provided', () => {
    const prompt = assembleMemoryPrompt(baseAgent, undefined, undefined, 'forest');
    expect(prompt.toLowerCase()).toContain('forest');
  });

  it('includes parent references for bred agent', () => {
    const parents = [
      { id: 6201n, name: 'ParentA' },
      { id: 6455n, name: 'ParentB' },
    ];
    const prompt = assembleMemoryPrompt(baseAgent, parents);
    expect(prompt).toContain('ParentA');
    expect(prompt).toContain('ParentB');
  });

  it('includes birth events when provided', () => {
    const events = ['Famine struck the region', 'Winter began'];
    const prompt = assembleMemoryPrompt(baseAgent, undefined, events);
    expect(prompt).toContain('Famine struck the region');
  });

  it('handles Gen 0 agent without parents', () => {
    const gen0 = { ...baseAgent, generation: 0 };
    const prompt = assembleMemoryPrompt(gen0);
    expect(prompt).toContain('TestAgent');
    // Should not crash, should still contain personality info
    expect(prompt.toLowerCase()).toContain('legacy');
  });
});
