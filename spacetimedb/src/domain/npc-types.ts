/** NPC fauna type constants, gene ranges, naming tables, and personality defaults. */

export type NpcType = 'grazer' | 'predator' | 'scavenger' | 'hive';

export const NPC_TYPES: NpcType[] = ['grazer', 'predator', 'scavenger', 'hive'];

/** Gene ranges per archetype: [min, max] */
export interface GeneRange {
  strength: [number, number];
  speed: [number, number];
  vision: [number, number];
  charisma: [number, number];
}

export const NPC_GENE_RANGES: Record<NpcType, GeneRange> = {
  grazer:    { strength: [1, 3],  speed: [2, 3], vision: [3, 5], charisma: [1, 3]  },
  predator:  { strength: [7, 10], speed: [2, 3], vision: [3, 4], charisma: [1, 3]  },
  scavenger: { strength: [1, 2],  speed: [3, 3], vision: [4, 5], charisma: [3, 5]  },
  hive:      { strength: [4, 6],  speed: [2, 2], vision: [3, 3], charisma: [7, 10] },
};

/** Name prefixes per archetype */
export const NPC_NAME_PREFIXES: Record<NpcType, string[]> = {
  grazer:    ['Elk', 'Gazelle', 'Doe', 'Bison', 'Hare'],
  predator:  ['Wolf', 'Lynx', 'Viper', 'Hawk', 'Fox'],
  scavenger: ['Crow', 'Vulture', 'Raven', 'Jackal', 'Hyena'],
  hive:      ['Ant', 'Bee', 'Wasp', 'Termite', 'Hornet'],
};

/** Personality defaults per archetype (temperament axes -3 to +3) */
export interface NpcPersonality {
  aggression: number;
  trust: number;
  curiosity: number;
  generosity: number;
  sociability: number;
  primaryValue: string;
  secondaryValue: string;
  drive: string;
}

export const NPC_PERSONALITIES: Record<NpcType, NpcPersonality> = {
  grazer: {
    aggression: -2,
    trust: 2,
    curiosity: 2,
    generosity: 1,
    sociability: 1,
    primaryValue: 'survival',
    secondaryValue: 'community',
    drive: 'wanderlust',
  },
  predator: {
    aggression: 3,
    trust: -2,
    curiosity: 0,
    generosity: -2,
    sociability: -1,
    primaryValue: 'dominance',
    secondaryValue: 'glory',
    drive: 'stalking',
  },
  scavenger: {
    aggression: -3,
    trust: 0,
    curiosity: 2,
    generosity: 0,
    sociability: 0,
    primaryValue: 'survival',
    secondaryValue: 'wealth',
    drive: 'scavenging',
  },
  hive: {
    aggression: 0,
    trust: 2,
    curiosity: 0,
    generosity: 3,
    sociability: 3,
    primaryValue: 'community',
    secondaryValue: 'legacy',
    drive: 'nesting',
  },
};

/** Target population distribution ratios */
export const NPC_DISTRIBUTION: Record<NpcType, number> = {
  grazer: 0.6,
  predator: 0.15,
  scavenger: 0.15,
  hive: 0.1,
};

/** Population config */
export const NPC_MIN_POPULATION = 200;
export const NPC_MAX_POPULATION = 500;
export const NPC_DENSITY_FACTOR = 0.6;
export const NPC_SPAWN_BATCH_SIZE = 20;
export const NPC_SPAWN_INTERVAL_TICKS = 10;
export const HIVE_MAX_SIZE = 5;
