import type { AgentAction, SignalClaim } from './types';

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

const VALID_CLAIM_TYPES = new Set(['food', 'danger', 'empty', 'agents']);

/**
 * Agent IDs arrive as numbers (SDK clients), bigints, or decimal strings
 * (HTTP API clients serialize u64 as string). Accept all three.
 */
function coerceId(value: unknown): bigint | null {
  if (typeof value === 'bigint') return value;
  if (typeof value === 'number' && Number.isInteger(value) && value >= 0) {
    return BigInt(value);
  }
  if (typeof value === 'string' && /^\d+$/.test(value)) {
    return BigInt(value);
  }
  return null;
}

function parseClaim(value: unknown): SignalClaim | undefined {
  if (typeof value !== 'object' || value === null) return undefined;
  const c = value as Record<string, unknown>;
  if (typeof c.type !== 'string' || !VALID_CLAIM_TYPES.has(c.type)) return undefined;
  if (typeof c.x !== 'number' || typeof c.y !== 'number') return undefined;
  return { type: c.type as SignalClaim['type'], x: c.x, y: c.y };
}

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

      case 'attack': {
        const targetId = coerceId(parsed.targetId);
        if (targetId === null) return null;
        return { action: 'attack', targetId };
      }

      case 'rest':
        return { action: 'rest' };

      case 'signal': {
        if (typeof parsed.message !== 'string') return null;
        if (typeof parsed.radius !== 'number') return null;
        const claim = parseClaim(parsed.claim);
        return { action: 'signal', message: parsed.message, radius: parsed.radius, claim };
      }

      case 'breed': {
        const partnerId = coerceId(parsed.partnerId);
        if (partnerId === null) return null;
        return { action: 'breed', partnerId };
      }

      case 'gift': {
        const targetId = coerceId(parsed.targetId);
        if (targetId === null) return null;
        if (typeof parsed.amount !== 'number') return null;
        return {
          action: 'gift',
          targetId,
          amount: parsed.amount,
        };
      }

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
