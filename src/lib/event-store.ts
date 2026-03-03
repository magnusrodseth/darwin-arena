/**
 * Global event store for transient SpacetimeDB event table data.
 * Event tables fire onInsert callbacks; this store buffers them
 * and notifies subscribers (e.g., the PixiJS effect renderer).
 */

export interface CombatEventData {
  x: number;
  y: number;
  damage: number;
  attackerName: string;
  defenderName: string;
  attackerId: bigint;
  defenderId: bigint;
}

export interface SignalEventData {
  x: number;
  y: number;
  message: string;
  senderId: bigint;
}

export interface DeathEventData {
  x: number;
  y: number;
  agentName: string;
  causeOfDeath: string;
  agentId: bigint;
}

export interface BirthEventData {
  x: number;
  y: number;
  offspringName: string;
  generation: number;
  offspringId: bigint;
}

type EventCallback<T> = (event: T) => void;

class EventStore {
  private combatListeners: EventCallback<CombatEventData>[] = [];
  private signalListeners: EventCallback<SignalEventData>[] = [];
  private deathListeners: EventCallback<DeathEventData>[] = [];
  private birthListeners: EventCallback<BirthEventData>[] = [];

  onCombat(cb: EventCallback<CombatEventData>) {
    this.combatListeners.push(cb);
    return () => {
      this.combatListeners = this.combatListeners.filter((l) => l !== cb);
    };
  }

  onSignal(cb: EventCallback<SignalEventData>) {
    this.signalListeners.push(cb);
    return () => {
      this.signalListeners = this.signalListeners.filter((l) => l !== cb);
    };
  }

  onDeath(cb: EventCallback<DeathEventData>) {
    this.deathListeners.push(cb);
    return () => {
      this.deathListeners = this.deathListeners.filter((l) => l !== cb);
    };
  }

  onBirth(cb: EventCallback<BirthEventData>) {
    this.birthListeners.push(cb);
    return () => {
      this.birthListeners = this.birthListeners.filter((l) => l !== cb);
    };
  }

  emitCombat(event: CombatEventData) {
    for (const cb of this.combatListeners) cb(event);
  }

  emitSignal(event: SignalEventData) {
    for (const cb of this.signalListeners) cb(event);
  }

  emitDeath(event: DeathEventData) {
    for (const cb of this.deathListeners) cb(event);
  }

  emitBirth(event: BirthEventData) {
    for (const cb of this.birthListeners) cb(event);
  }
}

export const eventStore = new EventStore();
