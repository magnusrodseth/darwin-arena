import type { Position, SignalClaim, TileData } from './types';
import { chebyshevDistance } from './spatial';

const MAX_MESSAGE_LENGTH = 64;

export function validateSignal(
  message: string,
  radius: number,
  vision: number
): { valid: boolean; error?: string } {
  if (message.length > MAX_MESSAGE_LENGTH) {
    return { valid: false, error: `Message exceeds ${MAX_MESSAGE_LENGTH} characters` };
  }
  if (radius < 1) {
    return { valid: false, error: 'Radius must be at least 1' };
  }
  if (radius > vision) {
    return { valid: false, error: 'Radius cannot exceed vision range' };
  }
  return { valid: true };
}

export function isWithinSignalRange(
  sender: Position,
  receiver: Position,
  radius: number
): boolean {
  return chebyshevDistance(sender, receiver) <= radius;
}

export function validateSignalClaim(
  claim: SignalClaim | undefined,
  _senderPos: Position,
  tiles: TileData[],
  agents: Array<Position & { strength: number }>
): { valid: boolean; verified: boolean | undefined } {
  if (!claim) {
    return { valid: true, verified: undefined };
  }

  const claimPos: Position = { x: claim.x, y: claim.y };

  switch (claim.type) {
    case 'food': {
      const tile = tiles.find((t) => t.x === claim.x && t.y === claim.y);
      return { valid: true, verified: tile?.foodAvailable === true };
    }
    case 'danger': {
      const hasStrong = agents.some(
        (a) => a.strength > 5 && chebyshevDistance(claimPos, a) <= 3
      );
      return { valid: true, verified: hasStrong };
    }
    case 'empty': {
      const hasNearby = agents.some(
        (a) => chebyshevDistance(claimPos, a) <= 2
      );
      return { valid: true, verified: !hasNearby };
    }
    case 'agents': {
      const hasAgent = agents.some(
        (a) => a.x === claim.x && a.y === claim.y
      );
      return { valid: true, verified: hasAgent };
    }
    default:
      return { valid: true, verified: undefined };
  }
}
