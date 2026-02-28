import { describe, it, expect } from 'vitest';
import { validateSignal, isWithinSignalRange, validateSignalClaim } from '../signal';
import type { SignalClaim, Position, TileData } from '../types';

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

describe('validateSignalClaim', () => {
  const senderPos: Position = { x: 5, y: 5 };

  const makeTile = (x: number, y: number, tileType: string, food: boolean): TileData => ({
    x,
    y,
    tileType: tileType as TileData['tileType'],
    foodAvailable: food,
    carrionEnergy: 0,
  });

  const makeAgent = (x: number, y: number, strength: number): Position & { strength: number } => ({
    x,
    y,
    strength,
  });

  it('signal with no claim is accepted, no honesty tracking', () => {
    const result = validateSignalClaim(undefined, senderPos, [], []);
    expect(result).toEqual({ valid: true, verified: undefined });
  });

  it('claim "food" at tile with food: verified = true', () => {
    const tiles = [makeTile(10, 10, 'forest', true)];
    const claim: SignalClaim = { type: 'food', x: 10, y: 10 };
    const result = validateSignalClaim(claim, senderPos, tiles, []);
    expect(result.valid).toBe(true);
    expect(result.verified).toBe(true);
  });

  it('claim "food" at tile without food: verified = false', () => {
    const tiles = [makeTile(10, 10, 'forest', false)];
    const claim: SignalClaim = { type: 'food', x: 10, y: 10 };
    const result = validateSignalClaim(claim, senderPos, tiles, []);
    expect(result.valid).toBe(true);
    expect(result.verified).toBe(false);
  });

  it('claim "food" at nonexistent tile: verified = false', () => {
    const claim: SignalClaim = { type: 'food', x: 99, y: 99 };
    const result = validateSignalClaim(claim, senderPos, [], []);
    expect(result.valid).toBe(true);
    expect(result.verified).toBe(false);
  });

  it('claim "danger" with strong agent nearby: verified = true', () => {
    const agents = [makeAgent(10, 11, 7)]; // strength > 5, within 3 tiles of (10,10)
    const claim: SignalClaim = { type: 'danger', x: 10, y: 10 };
    const result = validateSignalClaim(claim, senderPos, [], agents);
    expect(result.valid).toBe(true);
    expect(result.verified).toBe(true);
  });

  it('claim "danger" with no strong agents nearby: verified = false', () => {
    const agents = [makeAgent(10, 11, 3)]; // strength <= 5
    const claim: SignalClaim = { type: 'danger', x: 10, y: 10 };
    const result = validateSignalClaim(claim, senderPos, [], agents);
    expect(result.valid).toBe(true);
    expect(result.verified).toBe(false);
  });

  it('claim "danger" with strong agent too far away: verified = false', () => {
    const agents = [makeAgent(10, 20, 8)]; // strong but > 3 tiles from (10,10)
    const claim: SignalClaim = { type: 'danger', x: 10, y: 10 };
    const result = validateSignalClaim(claim, senderPos, [], agents);
    expect(result.valid).toBe(true);
    expect(result.verified).toBe(false);
  });

  it('claim "empty" at position with no agents within 2 tiles: verified = true', () => {
    const agents = [makeAgent(15, 15, 5)]; // far away
    const claim: SignalClaim = { type: 'empty', x: 10, y: 10 };
    const result = validateSignalClaim(claim, senderPos, [], agents);
    expect(result.valid).toBe(true);
    expect(result.verified).toBe(true);
  });

  it('claim "empty" at position with agent within 2 tiles: verified = false', () => {
    const agents = [makeAgent(11, 10, 5)]; // within 2 tiles of (10,10)
    const claim: SignalClaim = { type: 'empty', x: 10, y: 10 };
    const result = validateSignalClaim(claim, senderPos, [], agents);
    expect(result.valid).toBe(true);
    expect(result.verified).toBe(false);
  });

  it('claim "agents" at position with agent on that tile: verified = true', () => {
    const agents = [makeAgent(10, 10, 5)];
    const claim: SignalClaim = { type: 'agents', x: 10, y: 10 };
    const result = validateSignalClaim(claim, senderPos, [], agents);
    expect(result.valid).toBe(true);
    expect(result.verified).toBe(true);
  });

  it('claim "agents" at position with no agent: verified = false', () => {
    const agents = [makeAgent(11, 10, 5)]; // not exactly at (10,10)
    const claim: SignalClaim = { type: 'agents', x: 10, y: 10 };
    const result = validateSignalClaim(claim, senderPos, [], agents);
    expect(result.valid).toBe(true);
    expect(result.verified).toBe(false);
  });
});
