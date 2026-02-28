import type { TickCtx, TickState } from './types';
import { updateAgent } from './state';
import { validateGift, resolveGift } from '../domain/gift';

export function resolveGifts(ctx: TickCtx, state: TickState): void {
  const giftActions = state.actionGroups['gift'] || [];

  for (const entry of giftActions) {
    const a = state.agentById.get(entry.agentId.toString());
    if (!a) continue;

    const giftData = entry.action as {
      action: string;
      targetId: bigint;
      amount: number;
    };
    const target = state.agentById.get(giftData.targetId.toString());
    if (!target) continue;

    const validation = validateGift(giftData.amount, a.energy);
    if (!validation.valid) continue;

    const { newSenderEnergy, newRecipientEnergy } = resolveGift(
      a.energy,
      target.energy,
      giftData.amount
    );

    updateAgent(ctx, state, entry.agentId.toString(), {
      energy: newSenderEnergy,
      giftsGivenCount: a.giftsGivenCount + 1,
    });

    // Check if this is a new unique gifter for the recipient
    let isNewGifter = true;
    for (const log of ctx.db.giftLog.iter()) {
      if (log.giverId === a.id && log.receiverId === giftData.targetId) {
        isNewGifter = false;
        break;
      }
    }

    updateAgent(ctx, state, giftData.targetId.toString(), {
      energy: newRecipientEnergy,
      ...(isNewGifter ? { giftsReceivedUnique: target.giftsReceivedUnique + 1 } : {}),
    });

    // Update or create gift log — use giver index for O(k) lookup instead of full table scan
    let existingLog = null;
    for (const log of ctx.db.giftLog.gift_log_giver_id.filter(a.id)) {
      if (log.receiverId === giftData.targetId) {
        existingLog = log;
        break;
      }
    }

    if (existingLog) {
      ctx.db.giftLog.id.update({
        ...existingLog,
        totalGifted: existingLog.totalGifted + giftData.amount,
      });
    } else {
      ctx.db.giftLog.insert({
        id: 0n,
        giverId: a.id,
        receiverId: giftData.targetId,
        firstGiftTick: state.currentTick,
        totalGifted: giftData.amount,
      });
    }
  }
}
