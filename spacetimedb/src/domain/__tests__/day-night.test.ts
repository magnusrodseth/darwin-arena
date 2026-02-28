import { describe, it, expect } from 'vitest';
import { getDayNight, getEffectiveVision } from '../day-night';

describe('getDayNight', () => {
  it('tick 0 is day', () => {
    expect(getDayNight(0)).toBe('day');
  });

  it('tick 99 is day', () => {
    expect(getDayNight(99)).toBe('day');
  });

  it('tick 100 is night', () => {
    expect(getDayNight(100)).toBe('night');
  });

  it('tick 199 is night', () => {
    expect(getDayNight(199)).toBe('night');
  });

  it('tick 200 is day (new cycle)', () => {
    expect(getDayNight(200)).toBe('day');
  });

  it('tick 300 is night (second cycle)', () => {
    expect(getDayNight(300)).toBe('night');
  });

  it('tick 50 is day', () => {
    expect(getDayNight(50)).toBe('day');
  });

  it('tick 150 is night', () => {
    expect(getDayNight(150)).toBe('night');
  });

  it('large tick wraps correctly', () => {
    expect(getDayNight(1000)).toBe('day');
    expect(getDayNight(1100)).toBe('night');
  });
});

describe('getEffectiveVision', () => {
  it('day: full vision', () => {
    expect(getEffectiveVision(6, 'day')).toBe(6);
  });

  it('night: halved vision', () => {
    expect(getEffectiveVision(6, 'night')).toBe(3);
  });

  it('night: odd vision floors', () => {
    expect(getEffectiveVision(5, 'night')).toBe(2);
  });

  it('night: vision 1 stays 1 (minimum)', () => {
    expect(getEffectiveVision(1, 'night')).toBe(1);
  });

  it('night: vision 2 becomes 1', () => {
    expect(getEffectiveVision(2, 'night')).toBe(1);
  });

  it('day: vision 1 stays 1', () => {
    expect(getEffectiveVision(1, 'day')).toBe(1);
  });

  it('night: vision 10 becomes 5', () => {
    expect(getEffectiveVision(10, 'night')).toBe(5);
  });

  it('night: vision 3 becomes 1', () => {
    expect(getEffectiveVision(3, 'night')).toBe(1);
  });
});
