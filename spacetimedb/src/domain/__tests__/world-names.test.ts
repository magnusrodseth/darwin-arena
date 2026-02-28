import { describe, it, expect } from 'vitest';
import { generateIslandName, generateContinentName } from '../world-names';
import { createRng } from '../rng';

describe('generateIslandName', () => {
  it('same seed produces same name', () => {
    const rng1 = createRng(42);
    const rng2 = createRng(42);
    const [name1] = generateIslandName(rng1);
    const [name2] = generateIslandName(rng2);
    expect(name1).toBe(name2);
  });

  it('different seeds produce different names', () => {
    const rng1 = createRng(42);
    const rng2 = createRng(99);
    const [name1] = generateIslandName(rng1);
    const [name2] = generateIslandName(rng2);
    expect(name1).not.toBe(name2);
  });

  it('name contains recognizable parts (two words)', () => {
    const rng = createRng(1);
    const [name] = generateIslandName(rng);
    const parts = name.split(' ');
    expect(parts.length).toBe(2);
    expect(parts[0].length).toBeGreaterThan(3);
    expect(parts[1].length).toBeGreaterThan(1);
  });

  it('generates varied names across many seeds', () => {
    const names = new Set<string>();
    for (let seed = 0; seed < 50; seed++) {
      const [name] = generateIslandName(createRng(seed));
      names.add(name);
    }
    // Should generate at least 20 unique names from 50 seeds
    expect(names.size).toBeGreaterThanOrEqual(20);
  });
});

describe('generateContinentName', () => {
  it('strips island title and adds Greater prefix', () => {
    expect(generateContinentName('Thornwood Isle')).toBe('Greater Thornwood');
  });

  it('works with different island titles', () => {
    expect(generateContinentName('Coralridge Atoll')).toBe('Greater Coralridge');
  });
});
