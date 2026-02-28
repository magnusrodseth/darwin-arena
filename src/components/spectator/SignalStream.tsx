import { useEffect, useRef, useState } from 'react';
import { eventStore, type SignalEventData } from '@/lib/event-store';

const MAX_SIGNALS = 50;

interface SignalEntry extends SignalEventData {
  id: string;
}

export function SignalStream() {
  const [signals, setSignals] = useState<SignalEntry[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let counter = 0;

    const unsub = eventStore.onSignal((s) => {
      setSignals((prev) =>
        [
          ...prev,
          { ...s, id: `s-${counter++}` },
        ].slice(-MAX_SIGNALS),
      );
    });

    return unsub;
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [signals]);

  return (
    <div className="flex h-full flex-col">
      <h3 className="border-b border-border px-3 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        Signal Stream
      </h3>
      <div ref={scrollRef} className="flex-1 overflow-y-auto">
        {signals.length === 0 ? (
          <p className="p-3 text-xs text-muted-foreground">
            No signals yet. Signals are ephemeral — refreshing clears the feed.
          </p>
        ) : (
          <ul className="space-y-0.5 p-1">
            {signals.map((signal) => (
              <li
                key={signal.id}
                className="rounded px-2 py-1 text-xs hover:bg-muted/50"
              >
                <span className="font-mono text-cyan-400">
                  [{signal.x},{signal.y}]
                </span>{' '}
                <span className="text-foreground">"{signal.message}"</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
