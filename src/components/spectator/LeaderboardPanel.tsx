import { useState, useMemo } from 'react';
import { useSpacetimeDBQuery } from 'spacetimedb/tanstack';
import { tables } from '@/module_bindings';
import type { Agent } from '@/module_bindings/types';
import {
  LEADERBOARD_CATEGORIES,
  rankAgents,
  formatRankValue,
  type LeaderboardCategory,
} from '@/lib/leaderboard';

interface LeaderboardPanelProps {
  onSelectAgent?: (agentId: bigint) => void;
}

export function LeaderboardPanel({ onSelectAgent }: LeaderboardPanelProps) {
  const [category, setCategory] = useState<LeaderboardCategory>('survival');
  const [agents] = useSpacetimeDBQuery(tables.agent);
  const [worldStates] = useSpacetimeDBQuery(tables.worldState);

  const currentTick = worldStates.length > 0 ? worldStates[0].currentTick : 0n;

  // NPC fauna population counts
  const faunaCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const a of agents) {
      if (a.npcType) {
        counts[a.npcType] = (counts[a.npcType] || 0) + 1;
      }
    }
    return counts;
  }, [agents]);

  const sorted = useMemo(
    () => rankAgents(agents as Agent[], category, currentTick),
    [agents, category, currentTick],
  );

  return (
    <div className="flex h-full flex-col">
      <h3 className="border-b border-border px-3 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        Leaderboard
      </h3>
      <div className="flex gap-1 border-b border-border px-2 py-1">
        {LEADERBOARD_CATEGORIES.map((c) => (
          <button
            key={c.key}
            onClick={() => setCategory(c.key)}
            className={`rounded px-2 py-0.5 text-[10px] font-medium transition-colors ${
              category === c.key
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>
      <div className="flex-1 overflow-y-auto">
        {sorted.length === 0 ? (
          <p className="p-3 text-xs text-muted-foreground">No agents yet.</p>
        ) : (
          <ol className="space-y-0.5 p-1">
            {sorted.map((agent, i) => (
              <li
                key={agent.id.toString()}
                className="flex cursor-pointer items-center justify-between rounded px-2 py-1 text-xs hover:bg-muted/50"
                onClick={() => onSelectAgent?.(agent.id)}
              >
                <span>
                  <span className="font-mono text-muted-foreground">
                    {i + 1}.
                  </span>{' '}
                  {agent.name}
                </span>
                <span className="font-mono text-muted-foreground">
                  {formatRankValue(agent, category, currentTick)}
                </span>
              </li>
            ))}
          </ol>
        )}
      </div>
      {/* Fauna stats */}
      {Object.keys(faunaCounts).length > 0 && (
        <div className="border-t border-border px-3 py-2">
          <h4 className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
            Fauna
          </h4>
          <div className="flex flex-wrap gap-2 text-xs">
            {Object.entries(faunaCounts)
              .sort(([, a], [, b]) => b - a)
              .map(([type, count]) => (
                <span key={type} className="capitalize text-muted-foreground">
                  {type}: <span className="font-mono text-foreground">{count}</span>
                </span>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}
