import { describe, it, expect } from 'vitest';
import { getSeason, getFoodRespawnMultiplier, calculateFoodRespawnDelay } from '../seasons';

describe('getSeason', () => {
  it('tick 0 is spring', () => {
    expect(getSeason(0)).toBe('spring');
  });

  it('tick 999 is spring', () => {
    expect(getSeason(999)).toBe('spring');
  });

  it('tick 1000 is summer', () => {
    expect(getSeason(1000)).toBe('summer');
  });

  it('tick 1999 is summer', () => {
    expect(getSeason(1999)).toBe('summer');
  });

  it('tick 2000 is autumn', () => {
    expect(getSeason(2000)).toBe('autumn');
  });

  it('tick 2999 is autumn', () => {
    expect(getSeason(2999)).toBe('autumn');
  });

  it('tick 3000 is winter', () => {
    expect(getSeason(3000)).toBe('winter');
  });

  it('tick 3999 is winter', () => {
    expect(getSeason(3999)).toBe('winter');
  });

  it('tick 4000 wraps to spring', () => {
    expect(getSeason(4000)).toBe('spring');
  });

  it('tick 5000 wraps to summer', () => {
    expect(getSeason(5000)).toBe('summer');
  });

  it('mid-spring', () => {
    expect(getSeason(500)).toBe('spring');
  });

  it('mid-winter', () => {
    expect(getSeason(3500)).toBe('winter');
  });
});

describe('getFoodRespawnMultiplier', () => {
  it('spring is 0.8', () => {
    expect(getFoodRespawnMultiplier('spring')).toBe(0.8);
  });

  it('summer is 1.5', () => {
    expect(getFoodRespawnMultiplier('summer')).toBe(1.5);
  });

  it('autumn is 0.6', () => {
    expect(getFoodRespawnMultiplier('autumn')).toBe(0.6);
  });

  it('winter is 0.3', () => {
    expect(getFoodRespawnMultiplier('winter')).toBe(0.3);
  });
});

describe('calculateFoodRespawnDelay', () => {
  // Delay = floor(base / multiplier): higher multiplier = faster regrowth.
  it('spring: slightly slower than base', () => {
    expect(calculateFoodRespawnDelay(100, 'spring')).toBe(125);
  });

  it('summer: 50% faster than base', () => {
    expect(calculateFoodRespawnDelay(100, 'summer')).toBe(66);
  });

  it('autumn: noticeably slower than base', () => {
    expect(calculateFoodRespawnDelay(100, 'autumn')).toBe(166);
  });

  it('winter: over 3x slower than base', () => {
    expect(calculateFoodRespawnDelay(100, 'winter')).toBe(333);
  });

  it('floors the result', () => {
    expect(calculateFoodRespawnDelay(75, 'summer')).toBe(50);
  });

  it('odd base with winter', () => {
    expect(calculateFoodRespawnDelay(51, 'winter')).toBe(170);
  });

  it('zero base ticks', () => {
    expect(calculateFoodRespawnDelay(0, 'summer')).toBe(0);
  });
});
