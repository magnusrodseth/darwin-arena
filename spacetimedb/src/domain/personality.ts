import type { Rng } from './rng';
import { nextInt, nextFloat } from './rng';
import type {
  Temperament,
  Value,
  Drive,
  PersonalitySeed,
  TileType,
} from './types';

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

const TEMPERAMENT_MIN = -3;
const TEMPERAMENT_MAX = 3;

export interface BiomeBias {
  temperament: Temperament;
  valueBias?: Value[];
  driveBias?: Drive;
}

export function getBiomeBias(biome: TileType): BiomeBias {
  switch (biome) {
    case 'desert':
      return {
        temperament: { aggression: 0, trust: 0, curiosity: 0, generosity: -1, sociability: -1 },
        valueBias: ['survival', 'wealth'],
      };
    case 'forest':
      return {
        temperament: { aggression: 0, trust: 0, curiosity: 0, generosity: 1, sociability: 1 },
        valueBias: ['community', 'legacy'],
      };
    case 'cave':
      return {
        temperament: { aggression: 0, trust: 0, curiosity: -1, generosity: 0, sociability: 0 },
        driveBias: 'nesting',
      };
    case 'mountain':
      return {
        temperament: { aggression: 0, trust: -1, curiosity: -1, generosity: 0, sociability: 0 },
        valueBias: ['survival', 'dominance'],
      };
    case 'shallow_water':
      return {
        temperament: { aggression: 0, trust: 0, curiosity: 1, generosity: 0, sociability: 0 },
        valueBias: ['knowledge'],
      };
    case 'plains':
    default:
      return {
        temperament: { aggression: 0, trust: 0, curiosity: 0, generosity: 0, sociability: 0 },
      };
  }
}

function clampTemperament(value: number): number {
  return Math.max(TEMPERAMENT_MIN, Math.min(TEMPERAMENT_MAX, value));
}

function pickValue(rng: Rng, exclude?: Value): [Value, Rng] {
  const pool = exclude ? ALL_VALUES.filter((v) => v !== exclude) : ALL_VALUES;
  const [idx, nextRng] = nextInt(rng, 0, pool.length - 1);
  return [pool[idx], nextRng];
}

function pickDrive(rng: Rng): [Drive, Rng] {
  const [idx, nextRng] = nextInt(rng, 0, ALL_DRIVES.length - 1);
  return [ALL_DRIVES[idx], nextRng];
}

export function generatePersonalitySeed(
  spawnBiome: TileType,
  rng: Rng
): [PersonalitySeed, Rng] {
  const bias = getBiomeBias(spawnBiome);
  let currentRng = rng;

  // Generate temperament: random -3 to +3, then add bias and clamp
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
    const [base, r1] = nextInt(currentRng, TEMPERAMENT_MIN, TEMPERAMENT_MAX);
    currentRng = r1;
    temperament[axis] = clampTemperament(base + bias.temperament[axis]);
  }

  // Pick values, with optional biome bias
  let primaryValue: Value;
  let secondaryValue: Value;

  if (bias.valueBias && bias.valueBias.length >= 2) {
    // 50% chance to use the biome's preferred values
    const [useBias, r2] = nextFloat(currentRng);
    currentRng = r2;
    if (useBias < 0.5) {
      primaryValue = bias.valueBias[0];
      secondaryValue = bias.valueBias[1];
    } else {
      const [pv, r3] = pickValue(currentRng);
      currentRng = r3;
      primaryValue = pv;
      const [sv, r4] = pickValue(currentRng, primaryValue);
      currentRng = r4;
      secondaryValue = sv;
    }
  } else {
    const [pv, r3] = pickValue(currentRng);
    currentRng = r3;
    primaryValue = pv;
    const [sv, r4] = pickValue(currentRng, primaryValue);
    currentRng = r4;
    secondaryValue = sv;
  }

  // Pick drive with optional biome bias
  let drive: Drive;
  if (bias.driveBias) {
    // 40% chance to use biome drive bias
    const [useBias, r5] = nextFloat(currentRng);
    currentRng = r5;
    if (useBias < 0.4) {
      drive = bias.driveBias;
    } else {
      const [d, r6] = pickDrive(currentRng);
      currentRng = r6;
      drive = d;
    }
  } else {
    const [d, r6] = pickDrive(currentRng);
    currentRng = r6;
    drive = d;
  }

  return [{ temperament, primaryValue, secondaryValue, drive }, currentRng];
}

function describeAxis(name: string, value: number): string {
  const abs = Math.abs(value);
  const intensity =
    abs === 0 ? 'neutral' : abs === 1 ? 'slightly' : abs === 2 ? 'moderately' : 'highly';

  const labels: Record<string, [string, string]> = {
    aggression: ['peaceful', 'aggressive'],
    trust: ['suspicious', 'trusting'],
    curiosity: ['cautious', 'curious'],
    generosity: ['selfish', 'generous'],
    sociability: ['solitary', 'social'],
  };

  const [low, high] = labels[name] ?? ['low', 'high'];
  if (value === 0) return `neutral on ${name}`;
  return `${intensity} ${value > 0 ? high : low}`;
}

export function assembleMemoryPrompt(
  agent: {
    id: bigint;
    name: string;
    generation: number;
    temperament: Temperament;
    primaryValue: Value;
    secondaryValue: Value;
    drive: Drive;
  },
  parents?: Array<{ id: bigint; name: string }>,
  birthEvents?: string[],
  biome?: TileType
): string {
  const parts: string[] = [];

  // Identity
  parts.push(
    `You are ${agent.name}, generation ${agent.generation} agent.`
  );

  // Birth location
  if (biome) {
    parts.push(`You were born in ${biome} terrain.`);
  }

  // Temperament
  const axes: (keyof Temperament)[] = [
    'aggression',
    'trust',
    'curiosity',
    'generosity',
    'sociability',
  ];
  const tempDescriptions = axes.map((a) => describeAxis(a, agent.temperament[a]));
  parts.push(`Your temperament is ${tempDescriptions.join(', ')}.`);

  // Values
  parts.push(
    `You value ${agent.primaryValue} above all. Your secondary value is ${agent.secondaryValue}.`
  );

  // Drive
  parts.push(`You have a ${agent.drive} drive.`);

  // Parents
  if (parents && parents.length > 0) {
    const parentDescs = parents.map((p) => `${p.name} (#${p.id.toString()})`);
    parts.push(`Your parents: ${parentDescs.join(' and ')}.`);
  }

  // Birth events
  if (birthEvents && birthEvents.length > 0) {
    parts.push(`At your birth: ${birthEvents.join('. ')}.`);
  }

  return parts.join(' ');
}
