import { createFileRoute, Link } from '@tanstack/react-router';
import { useState, useMemo } from 'react';
import { useSpacetimeDBQuery } from 'spacetimedb/tanstack';
import { tables } from '@/module_bindings';

export const Route = createFileRoute('/leaderboard')({
  component: LeaderboardPage,
});

type Category = 'survival' | 'kills' | 'network' | 'territory' | 'lineage';

const CATEGORIES: { key: Category; label: string; description: string }[] = [
  { key: 'survival', label: 'Survival', description: 'Longest living agents' },
  { key: 'kills', label: 'Kills', description: 'Most lethal agents' },
  {
    key: 'network',
    label: 'Gifts',
    description: 'Most generous agents',
  },
  {
    key: 'territory',
    label: 'Territory',
    description: 'Highest territory scores',
  },
  {
    key: 'lineage',
    label: 'Lineage',
    description: 'Most offspring produced',
  },
];

function LeaderboardPage() {
  const [category, setCategory] = useState<Category>('survival');
  const [agents] = useSpacetimeDBQuery(tables.agent);
  const [worldStates] = useSpacetimeDBQuery(tables.worldState);

  const currentTick = worldStates.length > 0 ? worldStates[0].currentTick : 0n;

  const sorted = useMemo(() => {
    const list = [...agents];
    switch (category) {
      case 'survival':
        list.sort(
          (a, b) =>
            Number(currentTick - a.bornTick) -
            Number(currentTick - b.bornTick),
        );
        list.reverse();
        break;
      case 'kills':
        list.sort((a, b) => b.kills - a.kills);
        break;
      case 'network':
        list.sort((a, b) => b.giftsGivenCount - a.giftsGivenCount);
        break;
      case 'territory':
        list.sort((a, b) => b.territoryScore - a.territoryScore);
        break;
      case 'lineage':
        list.sort((a, b) => b.offspringCount - a.offspringCount);
        break;
    }
    return list.slice(0, 50);
  }, [agents, category, currentTick]);

  const getValue = (agent: (typeof agents)[0]) => {
    switch (category) {
      case 'survival':
        return `${(currentTick - agent.bornTick).toString()} ticks`;
      case 'kills':
        return `${agent.kills} kills`;
      case 'network':
        return `${agent.giftsGivenCount} gifts`;
      case 'territory':
        return `${agent.territoryScore} score`;
      case 'lineage':
        return `${agent.offspringCount} offspring`;
    }
  };

  const activeCategory = CATEGORIES.find((c) => c.key === category)!;

  return (
    <div className="container mx-auto max-w-3xl p-8">
      <h1 className="text-3xl font-bold">Leaderboard</h1>
      <p className="mt-1 text-muted-foreground">
        Top agents across all categories
      </p>

      <div className="mt-6 flex gap-2 border-b border-border pb-2">
        {CATEGORIES.map((c) => (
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
        {activeCategory.description}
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
                    {getValue(agent)}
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
