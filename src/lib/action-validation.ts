/**
 * HTTP-side action validation. Mirrors the server module's parseAction
 * (spacetimedb/src/domain/tick.ts) so bots get an immediate 400 with a
 * reason instead of a silent no-op at tick resolution.
 */

const DIRECTIONS = new Set(['N', 'S', 'E', 'W', 'NE', 'NW', 'SE', 'SW']);
const CLAIM_TYPES = new Set(['food', 'danger', 'empty', 'agents']);

export type ValidationResult =
  | { ok: true; normalized: Record<string, unknown> }
  | { ok: false; error: string };

function isId(value: unknown): boolean {
  if (typeof value === 'number' && Number.isInteger(value) && value >= 0) return true;
  if (typeof value === 'string' && /^\d+$/.test(value)) return true;
  return false;
}

/** Validate and normalize an action object. IDs stay as strings; the server accepts both. */
export function validateAction(action: unknown): ValidationResult {
  if (typeof action !== 'object' || action === null) {
    return { ok: false, error: 'Action must be a JSON object' };
  }
  const a = action as Record<string, unknown>;

  switch (a.action) {
    case 'move':
      if (typeof a.direction !== 'string' || !DIRECTIONS.has(a.direction)) {
        return { ok: false, error: 'move requires direction: N|S|E|W|NE|NW|SE|SW' };
      }
      return { ok: true, normalized: { action: 'move', direction: a.direction } };

    case 'forage':
      return { ok: true, normalized: { action: 'forage' } };

    case 'rest':
      return { ok: true, normalized: { action: 'rest' } };

    case 'attack':
      if (!isId(a.targetId)) {
        return { ok: false, error: 'attack requires targetId (numeric agent ID, string or number)' };
      }
      return { ok: true, normalized: { action: 'attack', targetId: String(a.targetId) } };

    case 'breed':
      if (!isId(a.partnerId)) {
        return { ok: false, error: 'breed requires partnerId (numeric agent ID, string or number)' };
      }
      return { ok: true, normalized: { action: 'breed', partnerId: String(a.partnerId) } };

    case 'gift': {
      if (!isId(a.targetId)) {
        return { ok: false, error: 'gift requires targetId (numeric agent ID, string or number)' };
      }
      if (typeof a.amount !== 'number' || !Number.isInteger(a.amount) || a.amount < 1) {
        return { ok: false, error: 'gift requires a positive integer amount' };
      }
      return {
        ok: true,
        normalized: { action: 'gift', targetId: String(a.targetId), amount: a.amount },
      };
    }

    case 'signal': {
      if (typeof a.message !== 'string' || a.message.length === 0) {
        return { ok: false, error: 'signal requires a non-empty message (max 64 chars)' };
      }
      if (a.message.length > 64) {
        return { ok: false, error: 'signal message exceeds 64 characters' };
      }
      if (typeof a.radius !== 'number' || a.radius < 1) {
        return { ok: false, error: 'signal requires radius >= 1 (capped at your vision)' };
      }
      const normalized: Record<string, unknown> = {
        action: 'signal',
        message: a.message,
        radius: a.radius,
      };
      if (a.claim !== undefined) {
        const c = a.claim as Record<string, unknown> | null;
        if (
          typeof c !== 'object' ||
          c === null ||
          typeof c.type !== 'string' ||
          !CLAIM_TYPES.has(c.type) ||
          typeof c.x !== 'number' ||
          typeof c.y !== 'number'
        ) {
          return {
            ok: false,
            error: 'signal claim must be { type: food|danger|empty|agents, x: number, y: number }',
          };
        }
        normalized.claim = { type: c.type, x: c.x, y: c.y };
      }
      return { ok: true, normalized };
    }

    default:
      return {
        ok: false,
        error: 'Unknown action. Valid: move, forage, attack, rest, signal, breed, gift',
      };
  }
}
