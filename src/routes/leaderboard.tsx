import { createFileRoute, Link } from '@tanstack/react-router';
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

export const Route = createFileRoute('/leaderboard')({
  component: LeaderboardPage,
});

const CATEGORY_DESCRIPTIONS: Record<LeaderboardCategory, string> = {
  survival: 'Longest living agents',
  kills: 'Most lethal agents',
  network: 'Most generous agents',
  lineage: 'Most offspring produced',
};

function LeaderboardPage() {
  const [category, setCategory] = useState<LeaderboardCategory>('survival');
  const [agents] = useSpacetimeDBQuery(tables.agent);
  const [worldStates] = useSpacetimeDBQuery(tables.worldState);

  const currentTick = worldStates.length > 0 ? worldStates[0].currentTick : 0n;

  const sorted = useMemo(
    () => rankAgents(agents as Agent[], category, currentTick, 50),
    [agents, category, currentTick],
  );

  return (
    <div className="container mx-auto max-w-3xl p-8">
      <h1 className="text-3xl font-bold">Leaderboard</h1>
      <p className="mt-1 text-muted-foreground">
        Top agents across all categories
      </p>

      <div className="mt-6 flex gap-2 border-b border-border pb-2">
        {LEADERBOARD_CATEGORIES.map((c) => (
          <button
            key={c.key}
            onClick={() => setCategory(c.key)}
            className={`rounded-md px-4 py-2 text-sm font-medium transition-colors ${
              category === c.key
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      <p className="mt-3 text-sm text-muted-foreground">
        {CATEGORY_DESCRIPTIONS[category]}
      </p>

      <div className="mt-4">
        {sorted.length === 0 ? (
          <p className="py-8 text-center text-muted-foreground">
            No agents yet. The world awaits its first competitors.
          </p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-muted-foreground">
                <th className="py-2 pr-4">#</th>
                <th className="py-2 pr-4">Agent</th>
                <th className="py-2 pr-4">Gen</th>
                <th className="py-2 text-right">Value</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((agent, i) => (
                <tr
                  key={agent.id.toString()}
                  className="border-b border-border/50 hover:bg-muted/50"
                >
                  <td className="py-2 pr-4 font-mono text-muted-foreground">
                    {i + 1}
                  </td>
                  <td className="py-2 pr-4">
                    <Link
                      to="/agent/$id"
                      params={{ id: agent.id.toString() }}
                      className="text-primary hover:underline"
                    >
                      {agent.name}
                    </Link>
                  </td>
                  <td className="py-2 pr-4 font-mono text-muted-foreground">
                    {agent.generation}
                  </td>
                  <td className="py-2 text-right font-mono">
                    {formatRankValue(agent, category, currentTick)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
