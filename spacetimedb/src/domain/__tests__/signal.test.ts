import { describe, it, expect } from 'vitest';
import { validateSignal, isWithinSignalRange } from '../signal';

describe('validateSignal', () => {
  it('valid signal with short message and valid radius', () => {
    const result = validateSignal('hello', 3, 5);
    expect(result).toEqual({ valid: true });
  });

  it('exactly 64 characters is valid', () => {
    const message = 'a'.repeat(64);
    const result = validateSignal(message, 1, 5);
    expect(result).toEqual({ valid: true });
  });

  it('65 characters is rejected', () => {
    const message = 'a'.repeat(65);
    const result = validateSignal(message, 1, 5);
    expect(result.valid).toBe(false);
    expect(result.error).toContain('64');
  });

  it('radius 0 is rejected', () => {
    const result = validateSignal('hello', 0, 5);
    expect(result.valid).toBe(false);
    expect(result.error).toContain('at least 1');
  });

  it('negative radius is rejected', () => {
    const result = validateSignal('hello', -1, 5);
    expect(result.valid).toBe(false);
    expect(result.error).toContain('at least 1');
  });

  it('radius exceeding vision is rejected', () => {
    const result = validateSignal('hello', 6, 5);
    expect(result.valid).toBe(false);
    expect(result.error).toContain('vision');
  });

  it('radius equal to vision is valid', () => {
    const result = validateSignal('hello', 5, 5);
    expect(result).toEqual({ valid: true });
  });

  it('radius 1 with vision 1 is valid', () => {
    const result = validateSignal('msg', 1, 1);
    expect(result).toEqual({ valid: true });
  });

  it('empty message is valid', () => {
    const result = validateSignal('', 1, 3);
    expect(result).toEqual({ valid: true });
  });
});

describe('isWithinSignalRange', () => {
  it('same position is within range', () => {
    expect(isWithinSignalRange({ x: 5, y: 5 }, { x: 5, y: 5 }, 3)).toBe(true);
  });

  it('adjacent position with radius 1', () => {
    expect(isWithinSignalRange({ x: 5, y: 5 }, { x: 6, y: 5 }, 1)).toBe(true);
  });

  it('diagonal distance 1 with radius 1', () => {
    expect(isWithinSignalRange({ x: 5, y: 5 }, { x: 6, y: 6 }, 1)).toBe(true);
  });

  it('distance 2 with radius 1 is out of range', () => {
    expect(isWithinSignalRange({ x: 5, y: 5 }, { x: 7, y: 5 }, 1)).toBe(false);
  });

  it('distance 3 with radius 3 is within range', () => {
    expect(isWithinSignalRange({ x: 0, y: 0 }, { x: 3, y: 0 }, 3)).toBe(true);
  });

  it('distance 4 with radius 3 is out of range', () => {
    expect(isWithinSignalRange({ x: 0, y: 0 }, { x: 4, y: 0 }, 3)).toBe(false);
  });

  it('chebyshev distance uses max of dx, dy', () => {
    // (0,0) to (2,3) -> chebyshev = 3
    expect(isWithinSignalRange({ x: 0, y: 0 }, { x: 2, y: 3 }, 3)).toBe(true);
    expect(isWithinSignalRange({ x: 0, y: 0 }, { x: 2, y: 3 }, 2)).toBe(false);
  });
});
