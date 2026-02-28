import { describe, it, expect } from 'vitest';
import { validateGift, resolveGift } from '../gift';

describe('validateGift', () => {
  it('valid gift within energy', () => {
    const result = validateGift(10, 50);
    expect(result).toEqual({ valid: true });
  });

  it('gift entire energy is valid', () => {
    const result = validateGift(50, 50);
    expect(result).toEqual({ valid: true });
  });

  it('gift 1 energy is valid', () => {
    const result = validateGift(1, 50);
    expect(result).toEqual({ valid: true });
  });

  it('gift 0 is invalid', () => {
    const result = validateGift(0, 50);
    expect(result.valid).toBe(false);
    expect(result.error).toContain('at least 1');
  });

  it('negative gift is invalid', () => {
    const result = validateGift(-5, 50);
    expect(result.valid).toBe(false);
    expect(result.error).toContain('at least 1');
  });

  it('gift exceeding sender energy is invalid', () => {
    const result = validateGift(51, 50);
    expect(result.valid).toBe(false);
    expect(result.error).toContain('Insufficient');
  });
});

describe('resolveGift', () => {
  it('transfers energy from sender to recipient', () => {
    const result = resolveGift(50, 40, 10);
    expect(result).toEqual({ newSenderEnergy: 40, newRecipientEnergy: 50 });
  });

  it('recipient energy capped at 100', () => {
    const result = resolveGift(50, 95, 10);
    expect(result).toEqual({ newSenderEnergy: 40, newRecipientEnergy: 100 });
  });

  it('recipient already at 100', () => {
    const result = resolveGift(50, 100, 10);
    expect(result).toEqual({ newSenderEnergy: 40, newRecipientEnergy: 100 });
  });

  it('gift all energy', () => {
    const result = resolveGift(30, 20, 30);
    expect(result).toEqual({ newSenderEnergy: 0, newRecipientEnergy: 50 });
  });

  it('gift 1 energy', () => {
    const result = resolveGift(10, 10, 1);
    expect(result).toEqual({ newSenderEnergy: 9, newRecipientEnergy: 11 });
  });
});
