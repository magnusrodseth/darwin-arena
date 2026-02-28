import type { TickCtx, TickState } from './types';
import { updateAgent } from './state';
import { validateSignal, validateSignalClaim } from '../domain/signal';
import { hasEnoughEnergy, applySignalCost } from '../domain/energy';
import type { SignalClaim } from '../domain/types';

export function resolveSignals(ctx: TickCtx, state: TickState): void {
  const signalActions = state.actionGroups['signal'] || [];

  for (const entry of signalActions) {
    const a = state.agentById.get(entry.agentId.toString());
    if (!a) continue;

    const sig = entry.action as {
      action: string;
      message: string;
      radius: number;
      claim?: { type: string; x: number; y: number };
    };
    const validation = validateSignal(sig.message, sig.radius, a.vision);
    if (!validation.valid) continue;
    if (!hasEnoughEnergy(a.energy, 2)) continue;

    // Validate structured claim if present
    let claim: SignalClaim | undefined;
    let claimVerified: boolean | undefined;

    if (sig.claim && sig.claim.type && sig.claim.x != null && sig.claim.y != null) {
      claim = {
        type: sig.claim.type as SignalClaim['type'],
        x: sig.claim.x,
        y: sig.claim.y,
      };

      // Collect agents for claim validation
      const agentPositions: Array<{ x: number; y: number; strength: number }> = [];
      for (const agent of state.agentById.values()) {
        agentPositions.push({ x: agent.x, y: agent.y, strength: agent.strength });
      }

      const claimResult = validateSignalClaim(
        claim,
        { x: a.x, y: a.y },
        state.tileDatas,
        agentPositions
      );
      claimVerified = claimResult.verified;

      // Update honesty counters
      if (claimVerified === true) {
        updateAgent(ctx, state, entry.agentId.toString(), {
          energy: applySignalCost(a.energy),
          honestSignals: a.honestSignals + 1,
        });
      } else if (claimVerified === false) {
        updateAgent(ctx, state, entry.agentId.toString(), {
          energy: applySignalCost(a.energy),
          dishonestSignals: a.dishonestSignals + 1,
        });
      } else {
        updateAgent(ctx, state, entry.agentId.toString(), {
          energy: applySignalCost(a.energy),
        });
      }
    } else {
      updateAgent(ctx, state, entry.agentId.toString(), {
        energy: applySignalCost(a.energy),
      });
    }

    ctx.db.signal.insert({
      id: 0n,
      senderId: a.id,
      senderCharisma: a.charisma,
      message: sig.message,
      x: a.x,
      y: a.y,
      radius: sig.radius,
      tick: state.currentTick,
      claimType: claim?.type ?? undefined,
      claimX: claim?.x ?? undefined,
      claimY: claim?.y ?? undefined,
      claimVerified: claimVerified ?? undefined,
    });
  }
}
