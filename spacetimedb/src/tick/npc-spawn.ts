/**
 * NPC population management.
 * Spawns NPC fauna to maintain target population, runs every N ticks.
 */
import type { TickCtx, TickState } from './types';
import { nextInt } from '../domain/rng';
import { toChunk } from '../domain/spatial';
import { selectSpawnRegion, selectSpawnTile } from '../domain/spawn-balancing';
import type { TileData } from '../domain/types';
import {
  NPC_TYPES,
  NPC_GENE_RANGES,
  NPC_NAME_PREFIXES,
  NPC_PERSONALITIES,
  NPC_DISTRIBUTION,
  NPC_MIN_POPULATION,
  NPC_MAX_POPULATION,
  NPC_DENSITY_FACTOR,
  NPC_SPAWN_BATCH_SIZE,
  NPC_SPAWN_INTERVAL_TICKS,
  HIVE_MAX_SIZE,
  type NpcType,
} from '../domain/npc-types';

/** Run every NPC_SPAWN_INTERVAL_TICKS ticks inside tick_update, after processDeaths. */
export function manageNpcPopulation(ctx: TickCtx, state: TickState): void {
  // Only run every N ticks
  if (state.currentTick % BigInt(NPC_SPAWN_INTERVAL_TICKS) !== 0n) return;

  // Count habitable tiles and current NPC population by type
  const habitableTiles = state.tileDatas.filter(
    t => t.tileType !== 'shallow_water'
  ).length;

  const target = Math.max(
    NPC_MIN_POPULATION,
    Math.min(NPC_MAX_POPULATION, Math.floor(habitableTiles * NPC_DENSITY_FACTOR))
  );

  const countByType: Record<NpcType, number> = {
    grazer: 0,
    predator: 0,
    scavenger: 0,
    hive: 0,
  };
  let totalNpc = 0;

  for (const agent of state.agentById.values()) {
    if (agent.npcType && agent.npcType in countByType) {
      countByType[agent.npcType as NpcType]++;
      totalNpc++;
    }
  }

  if (totalNpc >= target) return;

  // Compute deficit per type, sort by largest deficit first
  const deficits = NPC_TYPES.map(npcType => ({
    npcType,
    deficit: Math.floor(target * NPC_DISTRIBUTION[npcType]) - countByType[npcType],
  }))
    .filter(d => d.deficit > 0)
    .sort((a, b) => b.deficit - a.deficit);

  if (deficits.length === 0) return;

  // Collect continents for spawn region selection
  const continents: Array<{ id: number; agentCount: number; tileCount: number }> = [];
  for (const c of ctx.db.continent.iter()) {
    continents.push({
      id: Number(c.id),
      agentCount: c.agentCount,
      tileCount: c.tileCount,
    });
  }

  // Get agent positions for overcrowding checks
  const agentPositions: Array<{ x: number; y: number }> = [];
  for (const a of state.agentById.values()) {
    agentPositions.push({ x: a.x, y: a.y });
  }

  // Build hive group sizes for assignment
  const hiveSizes = new Map<string, number>();
  for (const a of state.agentById.values()) {
    if (a.npcType === 'hive' && a.hiveId !== undefined) {
      const key = a.hiveId.toString();
      hiveSizes.set(key, (hiveSizes.get(key) || 0) + 1);
    }
  }

  let spawned = 0;
  let typeIdx = 0;

  while (spawned < NPC_SPAWN_BATCH_SIZE && deficits.some(d => d.deficit > 0)) {
    // Round-robin: skip types with no remaining deficit
    let attempts = 0;
    while (deficits[typeIdx].deficit <= 0 && attempts < deficits.length) {
      typeIdx = (typeIdx + 1) % deficits.length;
      attempts++;
    }
    if (attempts >= deficits.length) break;

    const { npcType } = deficits[typeIdx];

    // Pick spawn region
    const regionId = selectSpawnRegion(continents);
    if (regionId < 0) break;

    // Get region tiles
    const regionTiles: TileData[] = state.tileDatas.filter(td => {
      const tileRow = state.tileByPos.get(`${td.x},${td.y}`);
      return tileRow && Number(tileRow.continentId) === regionId;
    });

    const [spawnPos, rng1] = selectSpawnTile(regionTiles, agentPositions, state.rng.value);
    state.rng.value = rng1;

    if (!spawnPos) {
      // Advance to next type on spawn failure
      typeIdx = (typeIdx + 1) % deficits.length;
      continue;
    }

    // Roll genes
    const ranges = NPC_GENE_RANGES[npcType];
    const [strength, rng2] = nextInt(state.rng.value, ranges.strength[0], ranges.strength[1]);
    const [speed, rng3] = nextInt(rng2, ranges.speed[0], ranges.speed[1]);
    const [vision, rng4] = nextInt(rng3, ranges.vision[0], ranges.vision[1]);
    const [charisma, rng5] = nextInt(rng4, ranges.charisma[0], ranges.charisma[1]);
    state.rng.value = rng5;

    // Generate name
    const prefixes = NPC_NAME_PREFIXES[npcType];
    const [prefixIdx, rng6] = nextInt(state.rng.value, 0, prefixes.length - 1);
    const [serial, rng7] = nextInt(rng6, 100, 999);
    state.rng.value = rng7;

    let name: string;
    let hiveId: bigint | undefined = undefined;

    if (npcType === 'hive') {
      // Find an existing hive with room, or create new
      let assignedHive: bigint | undefined;
      for (const [hid, size] of hiveSizes) {
        if (size < HIVE_MAX_SIZE) {
          assignedHive = BigInt(hid);
          hiveSizes.set(hid, size + 1);
          break;
        }
      }
      if (assignedHive === undefined) {
        // New hive group — use nextTick as unique ID
        assignedHive = state.nextTick + BigInt(spawned);
        hiveSizes.set(assignedHive.toString(), 1);
      }
      hiveId = assignedHive;
      name = `${prefixes[prefixIdx]}-H${Number(hiveId % 100n)}-${serial}`;
    } else {
      name = `${prefixes[prefixIdx]}-${serial}`;
    }

    const chunk = toChunk(spawnPos.x, spawnPos.y);
    const personality = NPC_PERSONALITIES[npcType];

    // Determine continent ID from spawn tile
    const spawnTileRow = state.tileByPos.get(`${spawnPos.x},${spawnPos.y}`);
    const continentId = spawnTileRow ? spawnTileRow.continentId : 0n;

    // Use module owner identity (ctx.sender from tick reducer)
    const newAgent = ctx.db.agent.insert({
      id: 0n,
      name,
      x: spawnPos.x,
      y: spawnPos.y,
      chunkX: chunk.chunkX,
      chunkY: chunk.chunkY,
      energy: 50,
      health: 50,
      strength,
      speed,
      vision,
      charisma,
      bornTick: state.currentTick,
      generation: 0,
      parentAId: undefined,
      parentBId: undefined,
      controllerId: ctx.sender,
      pendingAction: undefined,
      lastActionTick: 0n,
      kills: 0,
      giftsGivenCount: 0,
      offspringCount: 0,
      territoryScore: 0,
      continentId,
      // Personality from archetype defaults
      aggression: personality.aggression,
      trust: personality.trust,
      curiosity: personality.curiosity,
      generosity: personality.generosity,
      sociability: personality.sociability,
      primaryValue: personality.primaryValue,
      secondaryValue: personality.secondaryValue,
      drive: personality.drive,
      memoryPrompt: `NPC fauna (${npcType}). Instinct-driven behavior.`,
      // Reputation — fresh
      betrayalCount: 0,
      giftsReceivedUnique: 0,
      honestSignals: 0,
      dishonestSignals: 0,
      // NPC fields
      npcType,
      hiveId,
    });

    state.agentById.set(newAgent.id.toString(), newAgent);
    agentPositions.push({ x: spawnPos.x, y: spawnPos.y });

    // Update continent agent count
    const cont = ctx.db.continent.id.find(continentId);
    if (cont) {
      ctx.db.continent.id.update({ ...cont, agentCount: cont.agentCount + 1 });
    }

    state.birthCount++;
    spawned++;

    // Decrement deficit and advance to next type (round-robin)
    deficits[typeIdx].deficit--;
    typeIdx = (typeIdx + 1) % deficits.length;
  }

  // Update world state counters
  if (spawned > 0) {
    const ws = ctx.db.worldState.id.find(0n);
    if (ws) {
      ctx.db.worldState.id.update({
        ...ws,
        totalAgentsAlive: ws.totalAgentsAlive + spawned,
        totalAgentsEver: ws.totalAgentsEver + BigInt(spawned),
      });
    }
  }
}
