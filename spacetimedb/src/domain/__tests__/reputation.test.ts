import { describe, it, expect } from 'vitest';
import {
  detectBetrayal,
  calculateReciprocity,
  calculateSignalHonesty,
} from '../reputation';
import type { GiftLogEntry } from '../types';

describe('detectBetrayal', () => {
  it('returns true when attacker gifted target within window', () => {
    const giftLog: GiftLogEntry[] = [
      { fromId: 1n, toId: 2n, tick: 100n },
    ];
    expect(detectBetrayal(1n, 2n, giftLog, 200n, 200)).toBe(true);
  });

  it('returns false when gift was outside window', () => {
    const giftLog: GiftLogEntry[] = [
      { fromId: 1n, toId: 2n, tick: 100n },
    ];
    expect(detectBetrayal(1n, 2n, giftLog, 400n, 200)).toBe(false);
  });

  it('returns true when target gifted attacker within window (receiving direction)', () => {
    const giftLog: GiftLogEntry[] = [
      { fromId: 2n, toId: 1n, tick: 150n },
    ];
    expect(detectBetrayal(1n, 2n, giftLog, 200n, 200)).toBe(true);
  });

  it('returns false when no gift relationship exists', () => {
    const giftLog: GiftLogEntry[] = [
      { fromId: 3n, toId: 4n, tick: 100n },
    ];
    expect(detectBetrayal(1n, 2n, giftLog, 200n, 200)).toBe(false);
  });

  it('returns true when gift is exactly at window boundary', () => {
    const giftLog: GiftLogEntry[] = [
      { fromId: 1n, toId: 2n, tick: 100n },
    ];
    // currentTick=300, window=200 → earliest valid tick = 100
    expect(detectBetrayal(1n, 2n, giftLog, 300n, 200)).toBe(true);
  });

  it('returns false when gift is one tick before window', () => {
    const giftLog: GiftLogEntry[] = [
      { fromId: 1n, toId: 2n, tick: 99n },
    ];
    // currentTick=300, window=200 → earliest valid tick = 100
    expect(detectBetrayal(1n, 2n, giftLog, 300n, 200)).toBe(false);
  });

  it('uses default window of 200 ticks', () => {
    const giftLog: GiftLogEntry[] = [
      { fromId: 1n, toId: 2n, tick: 150n },
    ];
    expect(detectBetrayal(1n, 2n, giftLog, 300n)).toBe(true);
    expect(detectBetrayal(1n, 2n, giftLog, 400n)).toBe(false);
  });
});

describe('calculateReciprocity', () => {
  it('returns high value for generous, non-betraying agent', () => {
    expect(calculateReciprocity(15, 0)).toBe(15);
  });

  it('returns 0.5 for agent with 1 gift and 1 betrayal', () => {
    expect(calculateReciprocity(1, 1)).toBe(0.5);
  });

  it('returns 0 for agent with no gifts', () => {
    expect(calculateReciprocity(0, 0)).toBe(0);
  });

  it('betrayal count reduces reciprocity', () => {
    expect(calculateReciprocity(10, 0)).toBeGreaterThan(
      calculateReciprocity(10, 5)
    );
  });
});

describe('calculateSignalHonesty', () => {
  it('returns high value for mostly honest agent', () => {
    const honesty = calculateSignalHonesty(47, 3);
    expect(honesty).toBeCloseTo(47 / 51, 5);
  });

  it('returns 0 for agent with no track record', () => {
    expect(calculateSignalHonesty(0, 0)).toBe(0);
  });

  it('returns 0.5 for equally honest and dishonest', () => {
    expect(calculateSignalHonesty(5, 5)).toBeCloseTo(5 / 11, 5);
  });

  it('all honest signals gives near-1 value', () => {
    expect(calculateSignalHonesty(100, 0)).toBeCloseTo(100 / 101, 5);
  });

  it('all dishonest signals gives near-0 value', () => {
    expect(calculateSignalHonesty(0, 100)).toBeCloseTo(0 / 101, 5);
  });
});
