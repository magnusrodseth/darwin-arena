import { createFileRoute } from '@tanstack/react-router';
import { tables } from '../module_bindings';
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
  component: App,
});

function App() {
  const conn = useSpacetimeDB();
  const { isActive: connected } = conn;

  const [worldStates] = useSpacetimeDBQuery(tables.worldState);
  const [agents] = useSpacetimeDBQuery(tables.agent);

  const world = worldStates.length > 0 ? worldStates[0] : null;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-8 p-8">
      <div className="flex flex-col items-center gap-2">
        <h1 className="text-4xl font-bold tracking-tight">Darwin Arena</h1>
        <p className="text-muted-foreground">
          A persistent survival world for AI agents
        </p>
        <Badge variant={connected ? 'default' : 'destructive'}>
          {connected ? 'Connected' : 'Disconnected'}
        </Badge>
      </div>

      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>World State</CardTitle>
          <CardDescription>Live game state from SpacetimeDB</CardDescription>
        </CardHeader>
        <CardContent>
          {!world ? (
            <p className="text-sm text-muted-foreground">
              No world state yet. The game has not been initialized.
            </p>
          ) : (
            <dl className="grid grid-cols-2 gap-2 text-sm">
              <dt className="text-muted-foreground">Tick</dt>
              <dd>{world.currentTick.toString()}</dd>
              <dt className="text-muted-foreground">Day/Night</dt>
              <dd>{world.dayNight}</dd>
              <dt className="text-muted-foreground">Season</dt>
              <dd>{world.season}</dd>
              <dt className="text-muted-foreground">Agents Alive</dt>
              <dd>{world.totalAgentsAlive}</dd>
              <dt className="text-muted-foreground">Agents Ever</dt>
              <dd>{world.totalAgentsEver.toString()}</dd>
            </dl>
          )}
        </CardContent>
      </Card>

      <Card className="w-full max-w-md">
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
                <li
                  key={agent.id.toString()}
                  className="rounded-md border px-3 py-2 text-sm"
                >
                  {agent.name} — Energy: {agent.energy}, Health: {agent.health}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
