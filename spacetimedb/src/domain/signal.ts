import type { Position } from './types';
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
