import type { GiftLogEntry } from './types';

const DEFAULT_BETRAYAL_WINDOW = 200;

export function detectBetrayal(
  attackerId: bigint,
  targetId: bigint,
  giftLog: GiftLogEntry[],
  currentTick: bigint,
  window: number = DEFAULT_BETRAYAL_WINDOW
): boolean {
  const earliestTick = currentTick - BigInt(window);

  return giftLog.some(
    (entry) =>
      entry.tick >= earliestTick &&
      ((entry.fromId === attackerId && entry.toId === targetId) ||
        (entry.fromId === targetId && entry.toId === attackerId))
  );
}

export function calculateReciprocity(
  giftsGivenUnique: number,
  betrayalCount: number
): number {
  return giftsGivenUnique / (betrayalCount + 1);
}

export function calculateSignalHonesty(
  honestSignals: number,
  dishonestSignals: number
): number {
  const total = honestSignals + dishonestSignals;
  if (total === 0) return 0;
  return honestSignals / (total + 1);
}
