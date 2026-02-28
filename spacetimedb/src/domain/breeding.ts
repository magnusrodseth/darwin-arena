import type { Position, GeneStats } from './types';
import type { Rng } from './rng';
import { isAdjacent } from './spatial';
import { nextBool } from './rng';

const BREED_ENERGY_THRESHOLD = 30;
const MUTATION_CHANCE = 0.1;
const GENE_MIN = 1;
const GENE_MAX = 10;
const OFFSPRING_ENERGY = 40;
const OFFSPRING_HEALTH = 50;

export function canBreed(
  agentA: { energy: number; position: Position },
  agentB: { energy: number; position: Position },
  mutual: boolean
): boolean {
  if (!mutual) return false;
  if (!isAdjacent(agentA.position, agentB.position)) return false;
  if (agentA.energy < BREED_ENERGY_THRESHOLD) return false;
  if (agentB.energy < BREED_ENERGY_THRESHOLD) return false;
  return true;
}

function clampGene(value: number): number {
  return Math.max(GENE_MIN, Math.min(GENE_MAX, value));
}

function inheritGene(
  parentAValue: number,
  parentBValue: number,
  rng: Rng
): [number, Rng] {
  const [pickA, rng1] = nextBool(rng, 0.5);
  let value = pickA ? parentAValue : parentBValue;

  const [mutates, rng2] = nextBool(rng1, MUTATION_CHANCE);
  if (mutates) {
    const [direction, rng3] = nextBool(rng2, 0.5);
    value = clampGene(value + (direction ? 1 : -1));
    return [value, rng3];
  }

  return [value, rng2];
}

export function inheritGenes(
  parentA: GeneStats,
  parentB: GeneStats,
  rng: Rng
): [GeneStats, Rng] {
  let currentRng = rng;

  const [strength, rng1] = inheritGene(parentA.strength, parentB.strength, currentRng);
  currentRng = rng1;

  const [speed, rng2] = inheritGene(parentA.speed, parentB.speed, currentRng);
  currentRng = rng2;

  const [vision, rng3] = inheritGene(parentA.vision, parentB.vision, currentRng);
  currentRng = rng3;

  const [charisma, rng4] = inheritGene(parentA.charisma, parentB.charisma, currentRng);
  currentRng = rng4;

  return [{ strength, speed, vision, charisma }, currentRng];
}

export function calculateOffspringStats(
  parentAGen: number,
  parentBGen: number
): { energy: number; health: number; generation: number } {
  return {
    energy: OFFSPRING_ENERGY,
    health: OFFSPRING_HEALTH,
    generation: Math.max(parentAGen, parentBGen) + 1,
  };
}
