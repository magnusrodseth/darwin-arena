import type { AgentAction } from './types';

const VALID_ACTIONS = new Set([
  'move',
  'forage',
  'attack',
  'rest',
  'signal',
  'breed',
  'gift',
]);

const VALID_DIRECTIONS = new Set([
  'N',
  'S',
  'E',
  'W',
  'NE',
  'NW',
  'SE',
  'SW',
]);

export function parseAction(json: string): AgentAction | null {
  try {
    const parsed = JSON.parse(json);

    if (typeof parsed !== 'object' || parsed === null) return null;
    if (typeof parsed.action !== 'string') return null;
    if (!VALID_ACTIONS.has(parsed.action)) return null;

    switch (parsed.action) {
      case 'move':
        if (typeof parsed.direction !== 'string') return null;
        if (!VALID_DIRECTIONS.has(parsed.direction)) return null;
        return { action: 'move', direction: parsed.direction };

      case 'forage':
        return { action: 'forage' };

      case 'attack':
        if (typeof parsed.targetId !== 'number' && typeof parsed.targetId !== 'bigint')
          return null;
        return { action: 'attack', targetId: BigInt(parsed.targetId) };

      case 'rest':
        return { action: 'rest' };

      case 'signal':
        if (typeof parsed.message !== 'string') return null;
        if (typeof parsed.radius !== 'number') return null;
        return { action: 'signal', message: parsed.message, radius: parsed.radius };

      case 'breed':
        if (typeof parsed.partnerId !== 'number' && typeof parsed.partnerId !== 'bigint')
          return null;
        return { action: 'breed', partnerId: BigInt(parsed.partnerId) };

      case 'gift':
        if (typeof parsed.targetId !== 'number' && typeof parsed.targetId !== 'bigint')
          return null;
        if (typeof parsed.amount !== 'number') return null;
        return {
          action: 'gift',
          targetId: BigInt(parsed.targetId),
          amount: parsed.amount,
        };

      default:
        return null;
    }
  } catch {
    return null;
  }
}

export function groupActionsByType(
  actions: Array<{ agentId: number; action: AgentAction }>
): Record<string, Array<{ agentId: number; action: AgentAction }>> {
  const groups: Record<string, Array<{ agentId: number; action: AgentAction }>> = {};

  for (const entry of actions) {
    const type = entry.action.action;
    if (!groups[type]) {
      groups[type] = [];
    }
    groups[type].push(entry);
  }

  return groups;
}
