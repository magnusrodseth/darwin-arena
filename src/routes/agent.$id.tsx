import { createFileRoute, Link } from '@tanstack/react-router';
import { useMemo } from 'react';
import { useSpacetimeDBQuery } from 'spacetimedb/tanstack';
import { tables } from '@/module_bindings';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

export const Route = createFileRoute('/agent/$id')({
  component: AgentProfilePage,
});

/** Map temperament value (-3..+3) to a human-readable label */
function temperamentLabel(value: number | undefined): string {
  if (value == null) return '?';
  if (value <= -2) return 'Very Low';
  if (value === -1) return 'Low';
  if (value === 0) return 'Neutral';
  if (value === 1) return 'High';
  return 'Very High';
}

/** Inline bar that shows a value from -3..+3 mapped to 0..100% */
function TemperamentBar({ value }: { value: number | undefined }) {
  const pct = value != null ? ((value + 3) / 6) * 100 : 50;
  return (
    <div className="h-2 w-full rounded-full bg-muted">
      <div
        className="h-2 rounded-full bg-primary transition-all"
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

function AgentProfilePage() {
  const { id } = Route.useParams();
  const agentId = BigInt(id);

  const [agents] = useSpacetimeDBQuery(tables.agent);
  const [deadAgents] = useSpacetimeDBQuery(tables.deadAgent);
  const [worldStates] = useSpacetimeDBQuery(tables.worldState);

  const currentTick = worldStates.length > 0 ? worldStates[0].currentTick : 0n;

  const liveAgent = useMemo(
    () => agents.find((a) => a.id === agentId),
    [agents, agentId],
  );
  const deadAgent = useMemo(
    () => deadAgents.find((a) => a.id === agentId),
    [deadAgents, agentId],
  );

  const agent = liveAgent ?? deadAgent;
  const isDead = !liveAgent && !!deadAgent;

  const children = useMemo(
    () =>
      agents.filter(
        (a) =>
          (a.parentAId !== null &&
            a.parentAId !== undefined &&
            a.parentAId === agentId) ||
          (a.parentBId !== null &&
            a.parentBId !== undefined &&
            a.parentBId === agentId),
      ),
    [agents, agentId],
  );

  if (!agent) {
    return (
      <div className="container mx-auto max-w-2xl p-8">
        <h1 className="text-2xl font-bold">Agent Not Found</h1>
        <p className="mt-2 text-muted-foreground">
          Agent #{id} does not exist or has not been loaded yet.
        </p>
        <Link
          to="/"
          className="mt-4 inline-block text-sm text-primary hover:underline"
        >
          Back to Home
        </Link>
      </div>
    );
  }

  const ticksAlive = isDead
    ? (deadAgent!.ticksSurvived?.toString() ?? '?')
    : (currentTick - agent.bornTick).toString();

  return (
    <div className="container mx-auto max-w-2xl p-8">
      <div className="mb-6 flex items-center gap-3">
        <h1 className="text-3xl font-bold">{agent.name}</h1>
        <Badge variant={isDead ? 'destructive' : 'default'}>
          {isDead ? 'Dead' : 'Alive'}
        </Badge>
        <Badge variant="secondary">Gen {agent.generation}</Badge>
      </div>

      {isDead && deadAgent && (
        <Card className="mb-4 border-destructive/50">
          <CardContent className="pt-4">
            <p className="text-sm">
              <span className="font-medium text-destructive">
                Cause of Death:
              </span>{' '}
              {deadAgent.causeOfDeath}
            </p>
            <p className="text-sm text-muted-foreground">
              Died at tick {deadAgent.deathTick.toString()} after{' '}
              {deadAgent.ticksSurvived.toString()} ticks
            </p>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Stats</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-2 gap-2 text-sm">
              {!isDead && liveAgent && (
                <>
                  <dt className="text-muted-foreground">Energy</dt>
                  <dd className="font-mono">{liveAgent.energy}</dd>
                  <dt className="text-muted-foreground">Health</dt>
                  <dd className="font-mono">{liveAgent.health}</dd>
                </>
              )}
              <dt className="text-muted-foreground">Position</dt>
              <dd className="font-mono">
                ({agent.x}, {agent.y})
              </dd>
              <dt className="text-muted-foreground">Ticks Alive</dt>
              <dd className="font-mono">{ticksAlive}</dd>
              <dt className="text-muted-foreground">Born Tick</dt>
              <dd className="font-mono">{agent.bornTick.toString()}</dd>
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Genes</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-2 gap-2 text-sm">
              <dt className="text-muted-foreground">Strength</dt>
              <dd className="font-mono">{agent.strength}</dd>
              <dt className="text-muted-foreground">Speed</dt>
              <dd className="font-mono">{agent.speed}</dd>
              <dt className="text-muted-foreground">Vision</dt>
              <dd className="font-mono">{agent.vision}</dd>
              <dt className="text-muted-foreground">Charisma</dt>
              <dd className="font-mono">{agent.charisma}</dd>
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Lifetime</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-2 gap-2 text-sm">
              <dt className="text-muted-foreground">Kills</dt>
              <dd className="font-mono">{agent.kills}</dd>
              <dt className="text-muted-foreground">Gifts Given</dt>
              <dd className="font-mono">{agent.giftsGivenCount}</dd>
              <dt className="text-muted-foreground">Offspring</dt>
              <dd className="font-mono">{agent.offspringCount}</dd>
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Lineage</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 text-sm">
              {agent.parentAId !== null && agent.parentAId !== undefined ? (
                <div>
                  <span className="text-muted-foreground">Parent A: </span>
                  <Link
                    to="/agent/$id"
                    params={{ id: agent.parentAId.toString() }}
                    className="text-primary hover:underline"
                  >
                    #{agent.parentAId.toString()}
                  </Link>
                </div>
              ) : (
                <p className="text-muted-foreground">No parents (Gen 0)</p>
              )}
              {agent.parentBId !== null && agent.parentBId !== undefined && (
                <div>
                  <span className="text-muted-foreground">Parent B: </span>
                  <Link
                    to="/agent/$id"
                    params={{ id: agent.parentBId.toString() }}
                    className="text-primary hover:underline"
                  >
                    #{agent.parentBId.toString()}
                  </Link>
                </div>
              )}
              {children.length > 0 && (
                <div>
                  <span className="text-muted-foreground">
                    Children ({children.length}):
                  </span>
                  <ul className="mt-1 space-y-0.5">
                    {children.slice(0, 5).map((child) => (
                      <li key={child.id.toString()}>
                        <Link
                          to="/agent/$id"
                          params={{ id: child.id.toString() }}
                          className="text-primary hover:underline"
                        >
                          {child.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Personality & Reputation — available after schema update */}
      {(agent as Record<string, unknown>).aggression != null && (
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <Card className="md:col-span-2">
            <CardHeader>
              <CardTitle className="text-sm">Personality</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-2">
                  {(
                    [
                      ['Aggression', 'aggression'],
                      ['Trust', 'trust'],
                      ['Curiosity', 'curiosity'],
                      ['Generosity', 'generosity'],
                      ['Sociability', 'sociability'],
                    ] as const
                  ).map(([label, key]) => {
                    const val = (agent as Record<string, number>)[key];
                    return (
                      <div key={key}>
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-muted-foreground">{label}</span>
                          <span className="font-mono text-xs">
                            {temperamentLabel(val)}
                          </span>
                        </div>
                        <TemperamentBar value={val} />
                      </div>
                    );
                  })}
                </div>
                <dl className="grid grid-cols-2 gap-2 text-sm">
                  <dt className="text-muted-foreground">Primary Value</dt>
                  <dd className="font-mono capitalize">
                    {(agent as Record<string, string>).primaryValue ?? '?'}
                  </dd>
                  <dt className="text-muted-foreground">Secondary Value</dt>
                  <dd className="font-mono capitalize">
                    {(agent as Record<string, string>).secondaryValue ?? '?'}
                  </dd>
                  <dt className="text-muted-foreground">Drive</dt>
                  <dd className="font-mono capitalize">
                    {(agent as Record<string, string>).drive ?? '?'}
                  </dd>
                </dl>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Reputation</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="grid grid-cols-2 gap-2 text-sm">
                <dt className="text-muted-foreground">Betrayals</dt>
                <dd className="font-mono">
                  {(agent as Record<string, number>).betrayalCount ?? 0}
                </dd>
                <dt className="text-muted-foreground">Gifts Received (Unique)</dt>
                <dd className="font-mono">
                  {(agent as Record<string, number>).giftsReceivedUnique ?? 0}
                </dd>
                <dt className="text-muted-foreground">Honest Signals</dt>
                <dd className="font-mono">
                  {(agent as Record<string, number>).honestSignals ?? 0}
                </dd>
                <dt className="text-muted-foreground">Dishonest Signals</dt>
                <dd className="font-mono">
                  {(agent as Record<string, number>).dishonestSignals ?? 0}
                </dd>
              </dl>
            </CardContent>
          </Card>

          {(agent as Record<string, string>).memoryPrompt && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Memory Prompt</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="whitespace-pre-wrap text-xs text-muted-foreground">
                  {(agent as Record<string, string>).memoryPrompt}
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      <div className="mt-6 flex gap-3">
        {!isDead && (
          <Link
            to="/watch"
            className="rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground hover:bg-primary/90"
          >
            Watch on Map
          </Link>
        )}
        <Link
          to="/"
          className="rounded-md border border-border px-4 py-2 text-sm hover:bg-muted"
        >
          Back to Home
        </Link>
      </div>
    </div>
  );
}
