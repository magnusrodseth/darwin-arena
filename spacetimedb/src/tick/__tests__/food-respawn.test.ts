import { describe, it, expect } from 'vitest';
import { advanceFoodRespawns } from '../food-respawn';
import { FOOD_DECAY_TICKS } from '../../domain/forage';
import { fakeTable, makeTile, makeState } from './helpers';

function run(tiles: ReturnType<typeof makeTile>[], currentTick: bigint) {
  const table = fakeTable(tiles);
  const ctx = { db: { tile: table } };
  const state = makeState({ tiles });
  state.currentTick = currentTick;
  state.nextTick = currentTick + 1n;
  advanceFoodRespawns(ctx, state);
  return table;
}

describe('advanceFoodRespawns', () => {
  it('bootstraps a respawn timer for empty tiles with no schedule', () => {
    const tile = makeTile({ foodAvailable: false, foodRespawnTick: 0n });
    const table = run([tile], 100n);
    const updated = table.id.find(tile.id)!;
    expect(updated.foodAvailable).toBe(false);
    expect(updated.foodRespawnTick).toBeGreaterThan(100n);
  });

  it('spawns food when the respawn deadline passes and sets a decay deadline', () => {
    const tile = makeTile({ foodAvailable: false, foodRespawnTick: 50n });
    const table = run([tile], 100n);
    const updated = table.id.find(tile.id)!;
    expect(updated.foodAvailable).toBe(true);
    // New deadline is a decay deadline in the future
    expect(updated.foodRespawnTick).toBeGreaterThanOrEqual(
      101n + BigInt(FOOD_DECAY_TICKS)
    );
  });

  it('gives legacy standing food a decay deadline', () => {
    const tile = makeTile({ foodAvailable: true, foodRespawnTick: 0n });
    const table = run([tile], 100n);
    const updated = table.id.find(tile.id)!;
    expect(updated.foodAvailable).toBe(true);
    expect(updated.foodRespawnTick).toBeGreaterThan(100n);
  });

  it('rots standing food when the decay deadline passes', () => {
    const tile = makeTile({ foodAvailable: true, foodRespawnTick: 90n });
    const table = run([tile], 100n);
    const updated = table.id.find(tile.id)!;
    expect(updated.foodAvailable).toBe(false);
    expect(updated.foodRespawnTick).toBeGreaterThan(101n);
  });

  it('clamps deadlines scheduled under the old slow respawn scale', () => {
    // Old economy scheduled respawns 400-900 ticks out; the new forest scale
    // is 60 base. A deadline far beyond the new scale gets pulled in.
    const tile = makeTile({ foodAvailable: false, foodRespawnTick: 900n });
    const table = run([tile], 100n);
    const updated = table.id.find(tile.id)!;
    expect(updated.foodRespawnTick).toBeLessThan(400n);
  });

  it('ignores water tiles', () => {
    const tile = makeTile({ tileType: 'shallow_water', foodRespawnTick: 0n });
    const table = run([tile], 100n);
    const updated = table.id.find(tile.id)!;
    expect(updated.foodRespawnTick).toBe(0n);
  });

  it('desert tiles participate in the food cycle', () => {
    const tile = makeTile({ tileType: 'desert', foodAvailable: false, foodRespawnTick: 0n });
    const table = run([tile], 100n);
    const updated = table.id.find(tile.id)!;
    expect(updated.foodRespawnTick).toBeGreaterThan(100n);
  });
});
