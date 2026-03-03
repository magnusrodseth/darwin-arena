import { useEffect, useRef, useState } from 'react';
import { useSpacetimeDBQuery } from 'spacetimedb/tanstack';
import { tables } from '@/module_bindings';
import { eventStore } from '@/lib/event-store';

const MAX_EVENTS = 100;

interface LogEntry {
  id: string;
  tick: string;
  type: 'combat' | 'death' | 'birth' | 'world' | 'cycle' | 'persistent';
  message: string;
  agentId?: bigint;
}

const TYPE_COLORS: Record<LogEntry['type'], string> = {
  combat: 'text-red-400',
  death: 'text-orange-400',
  birth: 'text-green-400',
  world: 'text-blue-400',
  cycle: 'text-purple-400',
  persistent: 'text-muted-foreground',
};

const TYPE_LABELS: Record<LogEntry['type'], string> = {
  combat: 'Combat',
  death: 'Death',
  birth: 'Birth',
  world: 'World',
  cycle: 'Cycle',
  persistent: 'Event',
};

interface EventLogProps {
  onSelectAgent?: (agentId: bigint) => void;
}

export function EventLog({ onSelectAgent }: EventLogProps) {
  const [events, setEvents] = useState<LogEntry[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Subscribe to persistent world_event table
  const [worldEvents] = useSpacetimeDBQuery(tables.worldEvent);

  // Load persistent events into log
  useEffect(() => {
    const persistent: LogEntry[] = worldEvents.map((e) => ({
      id: `we-${e.id.toString()}`,
      tick: e.tick.toString(),
      type: 'persistent' as const,
      message: e.message,
    }));

    setEvents((prev) => {
      const transient = prev.filter((e) => e.type !== 'persistent');
      const next = [...persistent.slice(-20), ...transient].slice(-MAX_EVENTS);
      // Return prev if unchanged to avoid infinite re-renders when
      // useSpacetimeDBQuery returns a new [] reference while loading
      if (next.length === 0 && prev.length === 0) return prev;
      return next;
    });
  }, [worldEvents]);

  // Subscribe to transient event streams
  useEffect(() => {
    let counter = 0;

    const unsubCombat = eventStore.onCombat((e) => {
      setEvents((prev) =>
        [
          ...prev,
          {
            id: `c-${counter++}`,
            tick: '?',
            type: 'combat' as const,
            message: `${e.attackerName} hit ${e.defenderName} for ${e.damage} dmg`,
            agentId: e.attackerId,
          },
        ].slice(-MAX_EVENTS),
      );
    });

    const unsubDeath = eventStore.onDeath((e) => {
      setEvents((prev) =>
        [
          ...prev,
          {
            id: `d-${counter++}`,
            tick: '?',
            type: 'death' as const,
            message: `${e.agentName} died: ${e.causeOfDeath}`,
            agentId: e.agentId,
          },
        ].slice(-MAX_EVENTS),
      );
    });

    const unsubBirth = eventStore.onBirth((e) => {
      setEvents((prev) =>
        [
          ...prev,
          {
            id: `b-${counter++}`,
            tick: '?',
            type: 'birth' as const,
            message: `${e.offspringName} born (Gen ${e.generation})`,
            agentId: e.offspringId,
          },
        ].slice(-MAX_EVENTS),
      );
    });

    return () => {
      unsubCombat();
      unsubDeath();
      unsubBirth();
    };
  }, []);

  // Auto-scroll to bottom
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [events]);

  return (
    <div className="flex h-full flex-col">
      <h3 className="border-b border-border px-3 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        Event Log
      </h3>
      <div ref={scrollRef} className="flex-1 overflow-y-auto">
        {events.length === 0 ? (
          <p className="p-3 text-xs text-muted-foreground">
            No events yet.
          </p>
        ) : (
          <ul className="space-y-0.5 p-1">
            {events.map((event) => (
              <li
                key={event.id}
                className={`rounded px-2 py-1 text-xs hover:bg-muted/50${
                  event.agentId ? ' cursor-pointer' : ''
                }`}
                onClick={
                  event.agentId
                    ? () => onSelectAgent?.(event.agentId!)
                    : undefined
                }
              >
                <span className={`font-mono ${TYPE_COLORS[event.type]}`}>
                  [{TYPE_LABELS[event.type]}]
                </span>{' '}
                <span className="text-foreground">{event.message}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
