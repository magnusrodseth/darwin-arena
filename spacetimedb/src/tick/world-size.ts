import type { TickCtx, TickState } from './types';
import type { TileData, TileType } from '../domain/types';
import { tileKey, tileToData } from './state';
import { toChunk } from '../domain/spatial';
import { generateIslandName } from '../domain/world-names';
import {
  calculateDensity,
  shouldExpand,
  shouldContract,
  selectExpansionType,
  growContinent as growContinentDomain,
  emergeIsland as emergeIslandDomain,
  selectTilesForContraction,
} from '../domain/world-generation';
import { killAgent } from './deaths';
import { logWorldEvent } from './world-events';

export function updateWorldSize(ctx: TickCtx, state: TickState): void {
  if (Number(state.nextTick) % 100 !== 0) return;

  const aliveCount = state.agentById.size;
  const habitableTiles = state.tileByPos.size;
  const density = calculateDensity(aliveCount, habitableTiles);

  if (shouldExpand(density)) {
    expandWorld(ctx, state);
  } else if (shouldContract(density)) {
    contractWorld(ctx, state);
  }
}

function expandWorld(ctx: TickCtx, state: TickState): void {
  const [expansionType, rng1] = selectExpansionType(state.rng.value);
  state.rng.value = rng1;

  if (expansionType === 'grow') {
    growExistingContinent(ctx, state);
  } else {
    emergeNewIsland(ctx, state);
  }
}

function growExistingContinent(ctx: TickCtx, state: TickState): void {
  // Find continent with highest density
  let bestCont = null;
  let bestDensity = -1;
  for (const c of ctx.db.continent.iter()) {
    if (c.tileCount === 0) continue;
    const d = c.agentCount / c.tileCount;
    if (d > bestDensity) {
      bestDensity = d;
      bestCont = c;
    }
  }

  if (!bestCont) return;

  // Collect tiles for this continent
  const contTiles: TileData[] = [];
  for (const tileRow of state.tileByPos.values()) {
    if (tileRow.continentId === bestCont.id) {
      contTiles.push(tileToData(tileRow));
    }
  }

  const [newTiles, rng2] = growContinentDomain(contTiles, state.rng.value);
  state.rng.value = rng2;

  for (const td of newTiles) {
    const chunk = toChunk(td.x, td.y);
    const inserted = ctx.db.tile.insert({
      id: 0n,
      x: td.x,
      y: td.y,
      chunkX: chunk.chunkX,
      chunkY: chunk.chunkY,
      tileType: td.tileType,
      foodAvailable: td.foodAvailable,
      foodRespawnTick: 0n,
      carrionEnergy: 0,
      continentId: bestCont.id,
      createdTick: state.nextTick,
    });
    state.tileByPos.set(tileKey(td.x, td.y), inserted);
  }

  ctx.db.continent.id.update({
    ...bestCont,
    tileCount: bestCont.tileCount + newTiles.length,
  });

  if (newTiles.length > 0) {
    const message = `${bestCont.name} has grown by ${newTiles.length} tiles.`;
    ctx.db.worldChangeEvent.insert({
      id: 0n,
      tick: state.nextTick,
      changeType: 'grow',
      tilesAffected: newTiles.length,
      message,
    });
    logWorldEvent(ctx, state.nextTick, 'world_grow', message);
  }
}

function emergeNewIsland(ctx: TickCtx, state: TickState): void {
  // Build existing tile data from current state
  const existingTileData: TileData[] = [];
  for (const tileRow of state.tileByPos.values()) {
    existingTileData.push(tileToData(tileRow));
  }

  const [newTiles, rng2] = emergeIslandDomain(
    existingTileData,
    state.rng.value
  );
  state.rng.value = rng2;

  if (newTiles.length === 0) return;

  const [islandName, rng3] = generateIslandName(state.rng.value);
  state.rng.value = rng3;

  const newContinent = ctx.db.continent.insert({
    id: 0n,
    name: islandName,
    createdTick: state.nextTick,
    tileCount: newTiles.length,
    agentCount: 0,
    originX: newTiles[0].x,
    originY: newTiles[0].y,
  });

  for (const td of newTiles) {
    const chunk = toChunk(td.x, td.y);
    const inserted = ctx.db.tile.insert({
      id: 0n,
      x: td.x,
      y: td.y,
      chunkX: chunk.chunkX,
      chunkY: chunk.chunkY,
      tileType: td.tileType,
      foodAvailable: td.foodAvailable,
      foodRespawnTick: 0n,
      carrionEnergy: 0,
      continentId: newContinent.id,
      createdTick: state.nextTick,
    });
    state.tileByPos.set(tileKey(td.x, td.y), inserted);
  }

  const emergeMessage = `A new island has emerged: ${islandName}!`;
  ctx.db.worldChangeEvent.insert({
    id: 0n,
    tick: state.nextTick,
    changeType: 'emerge',
    tilesAffected: newTiles.length,
    message: emergeMessage,
  });
  logWorldEvent(ctx, state.nextTick, 'world_emerge', emergeMessage);
}

function contractWorld(ctx: TickCtx, state: TickState): void {
  const tilesWithAge = [...state.tileByPos.values()].map((tileRow) => ({
    x: tileRow.x,
    y: tileRow.y,
    tileType: tileRow.tileType as TileType,
    foodAvailable: tileRow.foodAvailable,
    carrionEnergy: tileRow.carrionEnergy,
    createdTick: Number(tileRow.createdTick),
    continentId: Number(tileRow.continentId),
  }));

  const continentInfos = [];
  for (const c of ctx.db.continent.iter()) {
    continentInfos.push({
      id: Number(c.id),
      tileCount: c.tileCount,
      isOrigin: c.createdTick === 0n,
    });
  }

  const toRemove = selectTilesForContraction(tilesWithAge, continentInfos, 30);
  const removedPositions = new Set<string>();

  for (const removeTile of toRemove) {
    const tileRow = state.tileByPos.get(
      tileKey(removeTile.x, removeTile.y)
    );
    if (tileRow) {
      ctx.db.tile.id.delete(tileRow.id);
      state.tileByPos.delete(tileKey(removeTile.x, removeTile.y));
      removedPositions.add(tileKey(removeTile.x, removeTile.y));

      const cont = ctx.db.continent.id.find(BigInt(removeTile.continentId));
      if (cont && cont.tileCount > 0) {
        ctx.db.continent.id.update({
          ...cont,
          tileCount: cont.tileCount - 1,
        });
      }
    }
  }

  // Agents standing on removed tiles drown instead of lingering on water.
  if (removedPositions.size > 0) {
    const stranded = [...state.agentById.values()].filter((a) =>
      removedPositions.has(tileKey(a.x, a.y))
    );
    for (const a of stranded) {
      killAgent(ctx, state, a, 'world_contraction');
    }
  }

  if (toRemove.length > 0) {
    const message = `The world has contracted. ${toRemove.length} tiles lost to the sea.`;
    ctx.db.worldChangeEvent.insert({
      id: 0n,
      tick: state.nextTick,
      changeType: 'contract',
      tilesAffected: toRemove.length,
      message,
    });
    logWorldEvent(ctx, state.nextTick, 'world_contract', message);
  }
}
