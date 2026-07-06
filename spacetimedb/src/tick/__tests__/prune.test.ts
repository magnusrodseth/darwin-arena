import { describe, it, expect } from 'vitest';
import { pruneHistory } from '../prune';
import { fakeTable, makeState } from './helpers';

function makeEvents(count: number) {
  return Array.from({ length: count }, (_, i) => ({
    id: BigInt(i + 1),
    tick: BigInt(i),
    eventType: 'test',
    message: `event ${i}`,
  }));
}

function makeDead(count: number) {
  return Array.from({ length: count }, (_, i) => ({
    id: BigInt(i + 1),
    deathTick: BigInt(i),
    name: `Dead-${i}`,
  }));
}

describe('pruneHistory', () => {
  it('keeps the newest 500 world events, deleting the oldest', () => {
    const worldEvent = fakeTable(makeEvents(620));
    const deadAgent = fakeTable(makeDead(10));
    const state = makeState();
    state.nextTick = 150n; // multiple of 50 → prune runs

    pruneHistory({ db: { worldEvent, deadAgent } }, state);

    expect(worldEvent.size()).toBe(500);
    // Oldest 120 deleted
    expect(worldEvent.id.find(1n)).toBeUndefined();
    expect(worldEvent.id.find(120n)).toBeUndefined();
    expect(worldEvent.id.find(121n)).toBeDefined();
    expect(worldEvent.id.find(620n)).toBeDefined();
  });

  it('caps dead_agent at 1500 by deathTick', () => {
    const worldEvent = fakeTable(makeEvents(5));
    const deadAgent = fakeTable(makeDead(1600));
    const state = makeState();
    state.nextTick = 200n;

    pruneHistory({ db: { worldEvent, deadAgent } }, state);

    expect(deadAgent.size()).toBe(1500);
    expect(deadAgent.id.find(1n)).toBeUndefined();
    expect(deadAgent.id.find(100n)).toBeUndefined();
    expect(deadAgent.id.find(101n)).toBeDefined();
  });

  it('only runs on the prune interval', () => {
    const worldEvent = fakeTable(makeEvents(620));
    const deadAgent = fakeTable(makeDead(10));
    const state = makeState();
    state.nextTick = 151n; // not a multiple of 50

    pruneHistory({ db: { worldEvent, deadAgent } }, state);

    expect(worldEvent.size()).toBe(620);
  });
});
