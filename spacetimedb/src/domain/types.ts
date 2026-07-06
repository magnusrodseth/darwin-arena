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
  claim?: SignalClaim;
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

// ── Personality & Identity ──

export type TemperamentAxis =
  | 'aggression'
  | 'trust'
  | 'curiosity'
  | 'generosity'
  | 'sociability';

export interface Temperament {
  aggression: number; // -3 to +3
  trust: number;
  curiosity: number;
  generosity: number;
  sociability: number;
}

export type Value =
  | 'survival'
  | 'legacy'
  | 'dominance'
  | 'knowledge'
  | 'community'
  | 'wealth'
  | 'glory';

export type Drive =
  | 'wanderlust'
  | 'nesting'
  | 'stalking'
  | 'scavenging'
  | 'preaching'
  | 'mimicry';

export interface PersonalitySeed {
  temperament: Temperament;
  primaryValue: Value;
  secondaryValue: Value;
  drive: Drive;
}

// ── Signal Claims ──

export type SignalClaimType = 'food' | 'danger' | 'empty' | 'agents';

export interface SignalClaim {
  type: SignalClaimType;
  x: number;
  y: number;
}

// ── Reputation ──

export interface ReputationData {
  betrayalCount: number;
  giftsGivenUnique: number;
  giftsReceivedUnique: number;
  honestSignals: number;
  dishonestSignals: number;
}

export interface GiftLogEntry {
  fromId: bigint;
  toId: bigint;
  tick: bigint;
}
