/** Pure TypeScript types for domain logic. No SpacetimeDB imports. */

export interface Position {
  x: number;
  y: number;
}

export interface ChunkPosition {
  chunkX: number;
  chunkY: number;
}

export interface AgentStats {
  energy: number;
  health: number;
  strength: number;
  speed: number;
  vision: number;
  charisma: number;
}

export interface GeneStats {
  strength: number;
  speed: number;
  vision: number;
  charisma: number;
}

export type Direction = 'N' | 'S' | 'E' | 'W' | 'NE' | 'NW' | 'SE' | 'SW';

export type TileType =
  | 'plains'
  | 'forest'
  | 'cave'
  | 'mountain'
  | 'desert'
  | 'shallow_water';

export interface TileData {
  x: number;
  y: number;
  tileType: TileType;
  foodAvailable: boolean;
  carrionEnergy: number;
}

export type DayNight = 'day' | 'night';
export type Season = 'spring' | 'summer' | 'autumn' | 'winter';

export type CauseOfDeath =
  | 'starvation'
  | `killed_by:${number}`
  | 'world_contraction';

export interface ActionMove {
  action: 'move';
  direction: Direction;
}
export interface ActionForage {
  action: 'forage';
}
export interface ActionAttack {
  action: 'attack';
  targetId: bigint;
}
export interface ActionRest {
  action: 'rest';
}
export interface ActionSignal {
  action: 'signal';
  message: string;
  radius: number;
}
export interface ActionBreed {
  action: 'breed';
  partnerId: bigint;
}
export interface ActionGift {
  action: 'gift';
  targetId: bigint;
  amount: number;
}

export type AgentAction =
  | ActionMove
  | ActionForage
  | ActionAttack
  | ActionRest
  | ActionSignal
  | ActionBreed
  | ActionGift;
