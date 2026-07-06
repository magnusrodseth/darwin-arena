import type { TickCtx, TickState } from './types';
import { updateAgent } from './state';
import { nextInt } from '../domain/rng';
import { toChunk } from '../domain/spatial';
import {
  canBreed,
  inheritGenes,
  calculateOffspringStats,
  inheritPersonality,
} from '../domain/breeding';
import { assembleMemoryPrompt } from '../domain/personality';
import { applyBreedCost } from '../domain/energy';
import { logWorldEvent } from './world-events';
import type { PersonalitySeed, TileType } from '../domain/types';

export function resolveBreeding(ctx: TickCtx, state: TickState): void {
  const breedActions = state.actionGroups['breed'] || [];
  const breedPairs = new Set<string>();

  for (const entry of breedActions) {
    const a = state.agentById.get(entry.agentId.toString());
    if (!a) continue;

    const breedData = entry.action as { action: string; partnerId: bigint };
    const partner = state.agentById.get(breedData.partnerId.toString());
    if (!partner) continue;

    // Deduplicate pairs
    const pairKey = [a.id.toString(), partner.id.toString()].sort().join('-');
    if (breedPairs.has(pairKey)) continue;

    // Check if partner is also trying to breed with this agent
    const partnerBreedAction = breedActions.find(
      (e) =>
        e.agentId === Number(partner.id) &&
        (e.action as { partnerId: bigint }).partnerId === a.id
    );
    const mutual = !!partnerBreedAction;

    if (
      !canBreed(
        { energy: a.energy, position: { x: a.x, y: a.y } },
        { energy: partner.energy, position: { x: partner.x, y: partner.y } },
        mutual
      )
    )
      continue;

    breedPairs.add(pairKey);

    // Inherit genes
    const [genes, rng1] = inheritGenes(
      {
        strength: a.strength,
        speed: a.speed,
        vision: a.vision,
        charisma: a.charisma,
      },
      {
        strength: partner.strength,
        speed: partner.speed,
        vision: partner.vision,
        charisma: partner.charisma,
      },
      state.rng.value
    );
    state.rng.value = rng1;

    // Inherit personality
    const parentASeed: PersonalitySeed = {
      temperament: {
        aggression: a.aggression,
        trust: a.trust,
        curiosity: a.curiosity,
        generosity: a.generosity,
        sociability: a.sociability,
      },
      primaryValue: a.primaryValue as PersonalitySeed['primaryValue'],
      secondaryValue: a.secondaryValue as PersonalitySeed['secondaryValue'],
      drive: a.drive as PersonalitySeed['drive'],
    };
    const parentBSeed: PersonalitySeed = {
      temperament: {
        aggression: partner.aggression,
        trust: partner.trust,
        curiosity: partner.curiosity,
        generosity: partner.generosity,
        sociability: partner.sociability,
      },
      primaryValue: partner.primaryValue as PersonalitySeed['primaryValue'],
      secondaryValue: partner.secondaryValue as PersonalitySeed['secondaryValue'],
      drive: partner.drive as PersonalitySeed['drive'],
    };

    // Determine birth biome
    const birthTile = state.tileByPos.get(`${a.x},${a.y}`);
    const birthBiome = (birthTile?.tileType ?? 'plains') as TileType;

    const [childPersonality, rng2] = inheritPersonality(
      parentASeed,
      parentBSeed,
      birthBiome,
      state.rng.value
    );
    state.rng.value = rng2;

    const stats = calculateOffspringStats(a.generation, partner.generation);
    const chunk = toChunk(a.x, a.y);

    // Deduct breed cost from both parents
    updateAgent(ctx, state, a.id.toString(), {
      energy: applyBreedCost(a.energy),
      offspringCount: a.offspringCount + 1,
    });

    updateAgent(ctx, state, partner.id.toString(), {
      energy: applyBreedCost(partner.energy),
      offspringCount: partner.offspringCount + 1,
    });

    // Create offspring name
    const [nameIdx, rng3] = nextInt(state.rng.value, 0, 999);
    state.rng.value = rng3;
    const parentBaseName = a.name.split('-')[0] || a.name;
    const offspringName = `${parentBaseName}-G${stats.generation}-${nameIdx}`;

    // Assemble memory prompt for offspring
    const memoryPrompt = assembleMemoryPrompt(
      {
        id: 0n,
        name: offspringName,
        generation: stats.generation,
        temperament: childPersonality.temperament,
        primaryValue: childPersonality.primaryValue,
        secondaryValue: childPersonality.secondaryValue,
        drive: childPersonality.drive,
      },
      [
        { id: a.id, name: a.name },
        { id: partner.id, name: partner.name },
      ],
      undefined,
      birthBiome
    );

    // Propagate NPC type: only if both parents are same NPC type
    const offspringNpcType =
      a.npcType && partner.npcType && a.npcType === partner.npcType
        ? a.npcType
        : undefined;
    const offspringHiveId =
      offspringNpcType === 'hive' ? (a.hiveId ?? partner.hiveId) : undefined;

    // Insert offspring
    const offspring = ctx.db.agent.insert({
      id: 0n,
      name: offspringName,
      x: a.x,
      y: a.y,
      chunkX: chunk.chunkX,
      chunkY: chunk.chunkY,
      energy: stats.energy,
      health: stats.health,
      strength: genes.strength,
      speed: genes.speed,
      vision: genes.vision,
      charisma: genes.charisma,
      bornTick: state.nextTick,
      generation: stats.generation,
      parentAId: a.id,
      parentBId: partner.id,
      controllerId: a.controllerId,
      pendingAction: undefined,
      lastActionTick: 0n,
      kills: 0,
      giftsGivenCount: 0,
      offspringCount: 0,
      territoryScore: 0,
      continentId: a.continentId,
      // Personality
      aggression: childPersonality.temperament.aggression,
      trust: childPersonality.temperament.trust,
      curiosity: childPersonality.temperament.curiosity,
      generosity: childPersonality.temperament.generosity,
      sociability: childPersonality.temperament.sociability,
      primaryValue: childPersonality.primaryValue,
      secondaryValue: childPersonality.secondaryValue,
      drive: childPersonality.drive,
      memoryPrompt,
      // Reputation — fresh start
      betrayalCount: 0,
      giftsReceivedUnique: 0,
      honestSignals: 0,
      dishonestSignals: 0,
      // NPC fauna
      npcType: offspringNpcType,
      hiveId: offspringHiveId,
    });

    state.agentById.set(offspring.id.toString(), offspring);
    state.birthCount++;

    // Insert birth event
    ctx.db.birthEvent.insert({
      id: 0n,
      tick: state.currentTick,
      offspringId: offspring.id,
      offspringName,
      parentAId: a.id,
      parentAName: a.name,
      parentBId: partner.id,
      parentBName: partner.name,
      generation: stats.generation,
      x: a.x,
      y: a.y,
    });

    // Player lineages are notable; NPC births would flood the log.
    if (!offspringNpcType) {
      logWorldEvent(
        ctx,
        state.nextTick,
        'birth',
        `${offspringName} (gen ${stats.generation}) was born to ${a.name} and ${partner.name}.`,
        { x: a.x, y: a.y, primaryAgentId: offspring.id }
      );
    }
  }
}
