import type { TickCtx, TickState } from './types';
import { updateAgent } from './state';
import { calculateDamage, applyDamage, canAttack } from '../domain/combat';
import { hasEnoughEnergy, applyAttackCost } from '../domain/energy';
import { detectBetrayal } from '../domain/reputation';
import type { GiftLogEntry } from '../domain/types';

export function resolveAttacks(ctx: TickCtx, state: TickState): void {
  const attackActions = state.actionGroups['attack'] || [];

  // Build gift log from gift_log table for betrayal detection
  const giftLog: GiftLogEntry[] = [];
  for (const log of ctx.db.giftLog.iter()) {
    giftLog.push({
      fromId: log.giverId,
      toId: log.receiverId,
      tick: log.firstGiftTick,
    });
  }

  for (const entry of attackActions) {
    const a = state.agentById.get(entry.agentId.toString());
    if (!a) continue;

    const targetId = (entry.action as { action: string; targetId: bigint })
      .targetId;
    const target = state.agentById.get(targetId.toString());
    if (!target) continue;

    if (!canAttack({ x: a.x, y: a.y }, { x: target.x, y: target.y })) continue;
    if (!hasEnoughEnergy(a.energy, 3)) continue;

    const damage = calculateDamage(a.strength);

    // Accumulate damage (simultaneous resolution)
    const prevDamage = state.damageDealt.get(targetId.toString()) || 0;
    state.damageDealt.set(targetId.toString(), prevDamage + damage);
    state.lastAttacker.set(targetId.toString(), a.id);

    // Check for betrayal (attacking someone within a gift relationship)
    const isBetrayal = detectBetrayal(a.id, targetId, giftLog, state.currentTick);
    if (isBetrayal) {
      updateAgent(ctx, state, a.id.toString(), {
        energy: applyAttackCost(a.energy),
        betrayalCount: a.betrayalCount + 1,
      });
    } else {
      // Deduct attack energy cost
      updateAgent(ctx, state, a.id.toString(), {
        energy: applyAttackCost(a.energy),
      });
    }

    // Insert combat event
    ctx.db.combatEvent.insert({
      id: 0n,
      tick: state.currentTick,
      attackerId: a.id,
      attackerName: a.name,
      defenderId: target.id,
      defenderName: target.name,
      damage,
      attackerStrength: a.strength,
      defenderStrength: target.strength,
      x: target.x,
      y: target.y,
    });
  }

  // Apply accumulated combat damage simultaneously
  for (const [targetIdStr, totalDamage] of state.damageDealt) {
    const target = state.agentById.get(targetIdStr);
    if (!target) continue;

    updateAgent(ctx, state, targetIdStr, {
      health: applyDamage(target.health, totalDamage),
    });
  }
}
