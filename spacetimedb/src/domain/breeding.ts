import type {
  Position,
  GeneStats,
  PersonalitySeed,
  Temperament,
  Value,
  Drive,
  TileType,
} from './types';
import type { Rng } from './rng';
import { isAdjacent } from './spatial';
import { nextBool, nextInt, nextFloat } from './rng';
import { getBiomeBias } from './personality';

// Must stay above the 30-energy breed cost so a parent at the threshold
// survives the act instead of breeding itself to 0 and starving.
const BREED_ENERGY_THRESHOLD = 45;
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

const ALL_VALUES: Value[] = [
  'survival',
  'legacy',
  'dominance',
  'knowledge',
  'community',
  'wealth',
  'glory',
];

const ALL_DRIVES: Drive[] = [
  'wanderlust',
  'nesting',
  'stalking',
  'scavenging',
  'preaching',
  'mimicry',
];

const VALUE_MUTATION_CHANCE = 0.1;
const DRIVE_RANDOM_CHANCE = 0.2;
const TEMPERAMENT_MIN = -3;
const TEMPERAMENT_MAX = 3;

function clampTemperament(value: number): number {
  return Math.max(TEMPERAMENT_MIN, Math.min(TEMPERAMENT_MAX, value));
}

export function inheritPersonality(
  parentA: PersonalitySeed,
  parentB: PersonalitySeed,
  birthBiome: TileType,
  rng: Rng
): [PersonalitySeed, Rng] {
  let currentRng = rng;
  const biomeBias = getBiomeBias(birthBiome);

  // 1. Temperament: average each axis, drift ±1, add small biome nudge, clamp
  const axes: (keyof Temperament)[] = [
    'aggression',
    'trust',
    'curiosity',
    'generosity',
    'sociability',
  ];
  const temperament: Temperament = {
    aggression: 0,
    trust: 0,
    curiosity: 0,
    generosity: 0,
    sociability: 0,
  };

  for (const axis of axes) {
    const avg = (parentA.temperament[axis] + parentB.temperament[axis]) / 2;
    const [drift, r1] = nextInt(currentRng, -1, 1);
    currentRng = r1;
    // Small biome nudge (half the bias strength vs fresh spawns)
    const biomeNudge = biomeBias.temperament[axis] * 0.5;
    temperament[axis] = clampTemperament(Math.round(avg + drift + biomeNudge));
  }

  // 2. Values: one from each parent, random order, 10% mutation chance
  let primaryValue: Value;
  let secondaryValue: Value;

  const [primaryFromA, r2] = nextBool(currentRng, 0.5);
  currentRng = r2;

  if (primaryFromA) {
    primaryValue = parentA.primaryValue;
    secondaryValue = parentB.primaryValue;
  } else {
    primaryValue = parentB.primaryValue;
    secondaryValue = parentA.primaryValue;
  }

  // Ensure different values
  if (primaryValue === secondaryValue) {
    secondaryValue = parentA.secondaryValue !== primaryValue
      ? parentA.secondaryValue
      : parentB.secondaryValue;
  }

  // 10% chance one value mutates
  const [mutates, r3] = nextBool(currentRng, VALUE_MUTATION_CHANCE);
  currentRng = r3;
  if (mutates) {
    const [mutateFirst, r4] = nextBool(currentRng, 0.5);
    currentRng = r4;
    const exclude = mutateFirst ? secondaryValue : primaryValue;
    const pool = ALL_VALUES.filter((v) => v !== exclude);
    const [idx, r5] = nextInt(currentRng, 0, pool.length - 1);
    currentRng = r5;
    if (mutateFirst) {
      primaryValue = pool[idx];
    } else {
      secondaryValue = pool[idx];
    }
  }

  // 3. Drive: 20% random, else 50/50 from parents
  let drive: Drive;
  const [isRandom, r6] = nextFloat(currentRng);
  currentRng = r6;

  if (isRandom < DRIVE_RANDOM_CHANCE) {
    const [idx, r7] = nextInt(currentRng, 0, ALL_DRIVES.length - 1);
    currentRng = r7;
    drive = ALL_DRIVES[idx];
  } else {
    const [fromA, r7] = nextBool(currentRng, 0.5);
    currentRng = r7;
    drive = fromA ? parentA.drive : parentB.drive;
  }

  return [{ temperament, primaryValue, secondaryValue, drive }, currentRng];
}
