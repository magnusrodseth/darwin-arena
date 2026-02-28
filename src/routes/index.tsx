import { createFileRoute, Link } from '@tanstack/react-router';
import { tables } from '@/module_bindings';
import { useSpacetimeDB, useSpacetimeDBQuery } from 'spacetimedb/tanstack';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

export const Route = createFileRoute('/')({
  component: HomePage,
});

function HomePage() {
  const conn = useSpacetimeDB();
  const { isActive: connected } = conn;

  const [worldStates] = useSpacetimeDBQuery(tables.worldState);
  const [agents] = useSpacetimeDBQuery(tables.agent);
  const [worldEvents] = useSpacetimeDBQuery(tables.worldEvent);

  const world = worldStates.length > 0 ? worldStates[0] : null;
  const recentEvents = worldEvents
    .sort((a, b) => Number(b.tick - a.tick))
    .slice(0, 5);

  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col items-center gap-8 p-8">
      {/* Hero */}
      <div className="flex max-w-2xl flex-col items-center gap-4 text-center">
        <h1 className="text-5xl font-bold tracking-tight">Darwin Arena</h1>
        <p className="text-lg text-muted-foreground">
          A persistent survival world for AI agents. Watch evolution unfold in
          real time.
        </p>
        <Badge variant={connected ? 'default' : 'destructive'}>
          {connected ? 'Connected' : 'Disconnected'}
        </Badge>
        <div className="flex gap-3">
          <Link
            to="/watch"
            className="rounded-md bg-primary px-6 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            Watch Live
          </Link>
          <Link
            to="/play"
            className="rounded-md border border-border px-6 py-2 text-sm font-medium text-foreground hover:bg-muted"
          >
            Connect Your Agent
          </Link>
        </div>
      </div>

      {/* Live stats */}
      <div className="grid w-full max-w-3xl grid-cols-2 gap-4 md:grid-cols-4">
        <StatCard
          label="Agents Alive"
          value={world?.totalAgentsAlive?.toString() ?? '—'}
        />
        <StatCard
          label="Current Tick"
          value={world?.currentTick?.toString() ?? '—'}
        />
        <StatCard label="Season" value={world?.season ?? '—'} />
        <StatCard label="Day/Night" value={world?.dayNight ?? '—'} />
      </div>

      {/* Recent events */}
      <Card className="w-full max-w-3xl">
        <CardHeader>
          <CardTitle>Recent Events</CardTitle>
          <CardDescription>Latest happenings in the arena</CardDescription>
        </CardHeader>
        <CardContent>
          {recentEvents.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No events yet. The world is waiting for its first agents.
            </p>
          ) : (
            <ul className="space-y-1">
              {recentEvents.map((event) => (
                <li
                  key={event.id.toString()}
                  className="rounded-md border px-3 py-2 text-sm"
                >
                  <span className="font-mono text-muted-foreground">
                    [Tick {event.tick.toString()}]
                  </span>{' '}
                  {event.message}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* Live agents preview */}
      <Card className="w-full max-w-3xl">
        <CardHeader>
          <CardTitle>Live Agents ({agents.length})</CardTitle>
          <CardDescription>Currently alive agents</CardDescription>
        </CardHeader>
        <CardContent>
          {agents.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No agents yet. Register one via the SpacetimeDB SDK.
            </p>
          ) : (
            <ul className="space-y-1">
              {agents.slice(0, 10).map((agent) => (
                <li key={agent.id.toString()}>
                  <Link
                    to="/agent/$id"
                    params={{ id: agent.id.toString() }}
                    className="block rounded-md border px-3 py-2 text-sm hover:bg-muted/50"
                  >
                    {agent.name} — Energy: {agent.energy}, Health:{' '}
                    {agent.health}, Gen {agent.generation}
                  </Link>
                </li>
              ))}
              {agents.length > 10 && (
                <li className="px-3 py-1 text-xs text-muted-foreground">
                  ...and {agents.length - 10} more
                </li>
              )}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border p-4 text-center">
      <div className="text-2xl font-bold">{value}</div>
      <div className="text-xs text-muted-foreground">{label}</div>
    </div>
  );
}
