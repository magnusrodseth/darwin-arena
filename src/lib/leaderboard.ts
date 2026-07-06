/**
 * Shared leaderboard logic for the full /leaderboard page and the watch
 * sidebar panel. NPCs are always excluded from player rankings.
 * The Territory category was removed: territoryScore is not yet computed
 * by the simulation, so ranking on it showed all zeros.
 */

export type LeaderboardCategory = 'survival' | 'kills' | 'network' | 'lineage';

export const LEADERBOARD_CATEGORIES: { key: LeaderboardCategory; label: string }[] = [
  { key: 'survival', label: 'Survival' },
  { key: 'kills', label: 'Kills' },
  { key: 'network', label: 'Gifts' },
  { key: 'lineage', label: 'Lineage' },
];

export interface RankableAgent {
  id: bigint;
  name: string;
  bornTick: bigint;
  kills: number;
  giftsGivenCount: number;
  offspringCount: number;
  npcType?: string | null;
}

export function rankAgents<T extends RankableAgent>(
  agents: readonly T[],
  category: LeaderboardCategory,
  currentTick: bigint,
  limit = 10
): T[] {
  const list = agents.filter((a) => !a.npcType);
  switch (category) {
    case 'survival':
      list.sort((a, b) => Number(currentTick - b.bornTick) - Number(currentTick - a.bornTick));
      break;
    case 'kills':
      list.sort((a, b) => b.kills - a.kills);
      break;
    case 'network':
      list.sort((a, b) => b.giftsGivenCount - a.giftsGivenCount);
      break;
    case 'lineage':
      list.sort((a, b) => b.offspringCount - a.offspringCount);
      break;
  }
  return list.slice(0, limit);
}

export function formatRankValue(
  agent: RankableAgent,
  category: LeaderboardCategory,
  currentTick: bigint
): string {
  switch (category) {
    case 'survival':
      return `${(currentTick - agent.bornTick).toString()} ticks`;
    case 'kills':
      return `${agent.kills} kills`;
    case 'network':
      return `${agent.giftsGivenCount} gifts`;
    case 'lineage':
      return `${agent.offspringCount} offspring`;
  }
}
