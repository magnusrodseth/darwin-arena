import { describe, it, expect } from 'vitest';
import { finalizeWorldState } from '../finalize';
import { fakeTable, makeWorldState, makeState, makeAgent } from './helpers';

describe('finalizeWorldState', () => {
  it('does not clobber counters written after the tick-start snapshot', () => {
    // Snapshot taken at tick start
    const snapshot = makeWorldState({ totalAgentsEver: 10n });
    // Meanwhile the row advanced (e.g. registrations committed mid-tick)
    const liveRow = { ...snapshot, totalAgentsEver: 13n };
    const worldState = fakeTable([liveRow]);
    const ctx = { db: { worldState } };

    const state = makeState({ worldState: snapshot });
    state.birthCount = 2;

    finalizeWorldState(ctx, state);

    const updated = worldState.id.find(0n)!;
    // Births add to the FRESH value, not the stale snapshot (10n)
    expect(updated.totalAgentsEver).toBe(15n);
  });

  it('sets totalAgentsAlive from the authoritative agent map size', () => {
    const ws = makeWorldState({ totalAgentsAlive: 999 });
    const worldState = fakeTable([ws]);
    const ctx = { db: { worldState } };

    const state = makeState({
      worldState: ws,
      agents: [makeAgent({ id: 1n }), makeAgent({ id: 2n }), makeAgent({ id: 3n })],
    });

    finalizeWorldState(ctx, state);

    expect(worldState.id.find(0n)!.totalAgentsAlive).toBe(3);
  });

  it('advances the tick and applies cycle results', () => {
    const ws = makeWorldState({ currentTick: 100n });
    const worldState = fakeTable([ws]);
    const ctx = { db: { worldState } };

    const state = makeState({ worldState: ws });
    state.newDayNight = 'night';
    state.newSeason = 'summer';

    finalizeWorldState(ctx, state);

    const updated = worldState.id.find(0n)!;
    expect(updated.currentTick).toBe(101n);
    expect(updated.dayNight).toBe('night');
    expect(updated.season).toBe('summer');
    expect(updated.rngSeed).not.toBe(ws.rngSeed);
  });
});
