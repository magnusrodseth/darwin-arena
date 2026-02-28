import type { Rng } from './rng';
import { nextInt } from './rng';

const PREFIXES = [
  'Thorn', 'Coral', 'Ash', 'Dusk', 'Storm', 'Iron', 'Frost', 'Shadow',
  'Ember', 'Stone', 'Mist', 'Drift', 'Raven', 'Bone', 'Cinder', 'Moss',
  'Grim', 'Salt', 'Wither', 'Hollow',
];

const SUFFIXES = [
  'wood', 'ridge', 'hollow', 'haven', 'peak', 'fall', 'shore', 'vale',
  'watch', 'moor', 'crest', 'bloom', 'marsh', 'stone', 'wind', 'gate',
  'bend', 'field', 'reach', 'grove',
];

const ISLAND_TITLES = [
  'Isle', 'Flats', 'Atoll', 'Key', 'Rock', 'Shoal',
];

export function generateIslandName(rng: Rng): [string, Rng] {
  const [prefixIdx, rng1] = nextInt(rng, 0, PREFIXES.length - 1);
  const [suffixIdx, rng2] = nextInt(rng1, 0, SUFFIXES.length - 1);
  const [titleIdx, rng3] = nextInt(rng2, 0, ISLAND_TITLES.length - 1);

  const name = `${PREFIXES[prefixIdx]}${SUFFIXES[suffixIdx]} ${ISLAND_TITLES[titleIdx]}`;
  return [name, rng3];
}

export function generateContinentName(originIslandName: string): string {
  // Strip the island title suffix (e.g., "Thornwood Isle" → "Thornwood")
  const baseName = originIslandName.split(' ')[0];
  return `Greater ${baseName}`;
}
