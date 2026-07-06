import { describe, it, expect } from 'vitest';
import { canForage, calculateForageYield, resolveForageContention } from '../forage';
import { createRng } from '../rng';
import type { TileData } from '../types';

function makeTile(
  overrides: Partial<TileData> = {}
): TileData {
  return {
    x: 0,
    y: 0,
    tileType: 'plains',
    foodAvailable: false,
    carrionEnergy: 0,
    ...overrides,
  };
}

describe('canForage', () => {
  it('forest with food is forageable', () => {
    expect(canForage(makeTile({ tileType: 'forest', foodAvailable: true }))).toBe(true);
  });

  it('forest without food is not forageable', () => {
    expect(canForage(makeTile({ tileType: 'forest', foodAvailable: false }))).toBe(false);
  });

  it('plains with food is forageable', () => {
    expect(canForage(makeTile({ tileType: 'plains', foodAvailable: true }))).toBe(true);
  });

  it('desert with food is forageable (sparse but not a dead zone)', () => {
    expect(canForage(makeTile({ tileType: 'desert', foodAvailable: true }))).toBe(true);
  });

  it('tile with carrion is forageable regardless of type', () => {
    expect(canForage(makeTile({ tileType: 'desert', carrionEnergy: 10 }))).toBe(true);
  });

  it('tile with carrion and forest is forageable', () => {
    expect(
      canForage(makeTile({ tileType: 'forest', foodAvailable: true, carrionEnergy: 5 }))
    ).toBe(true);
  });

  it('mountain without carrion is not forageable', () => {
    expect(canForage(makeTile({ tileType: 'mountain' }))).toBe(false);
  });
});

describe('calculateForageYield', () => {
  it('returns carrion energy when available', () => {
    const rng = createRng(42);
    const [amount, returnedRng] = calculateForageYield(
      rng,
      makeTile({ carrionEnergy: 25 })
    );
    expect(amount).toBe(25);
    // rng should be unchanged since we used carrion directly
    expect(returnedRng).toBe(rng);
  });

  it('returns random 8-20 for forest food', () => {
    let rng = createRng(42);
    for (let i = 0; i < 50; i++) {
      const [amount, nextRng] = calculateForageYield(
        rng,
        makeTile({ tileType: 'forest', foodAvailable: true })
      );
      expect(amount).toBeGreaterThanOrEqual(8);
      expect(amount).toBeLessThanOrEqual(20);
      rng = nextRng;
    }
  });

  it('returns random 2-8 for plains food', () => {
    let rng = createRng(7);
    for (let i = 0; i < 50; i++) {
      const [amount, nextRng] = calculateForageYield(
        rng,
        makeTile({ tileType: 'plains', foodAvailable: true })
      );
      expect(amount).toBeGreaterThanOrEqual(2);
      expect(amount).toBeLessThanOrEqual(8);
      rng = nextRng;
    }
  });

  it('is deterministic for same seed', () => {
    const rng1 = createRng(99);
    const rng2 = createRng(99);
    const tile = makeTile({ tileType: 'forest', foodAvailable: true });
    const [a1] = calculateForageYield(rng1, tile);
    const [a2] = calculateForageYield(rng2, tile);
    expect(a1).toBe(a2);
  });
});

describe('resolveForageContention', () => {
  it('single forager gets all food', () => {
    const rng = createRng(1);
    const [shares] = resolveForageContention(1, 10, rng);
    expect(shares).toEqual([10]);
  });

  it('two foragers split evenly', () => {
    const rng = createRng(1);
    const [shares] = resolveForageContention(2, 10, rng);
    expect(shares[0] + shares[1]).toBe(10);
    expect(shares[0]).toBe(5);
    expect(shares[1]).toBe(5);
  });

  it('excess is distributed randomly', () => {
    const rng = createRng(1);
    const [shares] = resolveForageContention(3, 10, rng);
    expect(shares.reduce((a, b) => a + b, 0)).toBe(10);
    // base share is 3 each (9 total), 1 excess goes to a random forager
    const sorted = [...shares].sort((a, b) => a - b);
    expect(sorted[0]).toBe(3);
    expect(sorted[1]).toBe(3);
    expect(sorted[2]).toBe(4);
  });

  it('zero foragers returns empty array', () => {
    const rng = createRng(1);
    const [shares] = resolveForageContention(0, 10, rng);
    expect(shares).toEqual([]);
  });

  it('total food distributed equals input', () => {
    const rng = createRng(42);
    const [shares] = resolveForageContention(7, 50, rng);
    expect(shares.reduce((a, b) => a + b, 0)).toBe(50);
    expect(shares.length).toBe(7);
  });
});
