import prand from 'pure-rand';

export type Rng = prand.RandomGenerator;

export function createRng(seed: number): Rng {
  return prand.mersenne(seed);
}

export function nextInt(rng: Rng, min: number, max: number): [number, Rng] {
  const [value, nextRng] = prand.uniformIntDistribution(min, max, rng);
  return [value, nextRng];
}

export function nextFloat(rng: Rng): [number, Rng] {
  const [value, nextRng] = prand.uniformIntDistribution(0, 2147483647, rng);
  return [value / 2147483647, nextRng];
}

export function nextBool(rng: Rng, probability: number): [boolean, Rng] {
  const [value, nextRng] = nextFloat(rng);
  return [value < probability, nextRng];
}
