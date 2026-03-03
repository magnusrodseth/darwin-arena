import { Badge } from '@/components/ui/badge';

interface AgentInspectorProps {
  agent: {
    id: bigint;
    name: string;
    x: number;
    y: number;
    energy: number;
    health: number;
    strength: number;
    speed: number;
    vision: number;
    charisma: number;
    generation: number;
    bornTick: bigint;
    kills: number;
    giftsGivenCount: number;
    offspringCount: number;
    npcType?: string;
    pendingAction?: string;
    drive?: string;
    primaryValue?: string;
    secondaryValue?: string;
    aggression?: number;
    trust?: number;
    curiosity?: number;
    generosity?: number;
    sociability?: number;
  };
  currentTick: bigint;
  isFollowing: boolean;
  onFollow: () => void;
  onClose: () => void;
}

export function AgentInspector({
  agent,
  currentTick,
  isFollowing,
  onFollow,
  onClose,
}: AgentInspectorProps) {
  const ticksAlive = currentTick - agent.bornTick;

  return (
    <div className="border-t border-border bg-background p-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-bold">{agent.name}</h3>
          <Badge variant="secondary" className="text-[10px]">
            Gen {agent.generation}
          </Badge>
          {agent.npcType && (
            <Badge variant="outline" className="text-[10px] capitalize">
              Fauna: {agent.npcType}
            </Badge>
          )}
          {agent.pendingAction && (
            <Badge variant="secondary" className="text-[10px]">
              {agent.pendingAction}
            </Badge>
          )}
        </div>
        <div className="flex gap-1">
          <button
            onClick={onFollow}
            className={`rounded px-2 py-0.5 text-[10px] ${
              isFollowing
                ? 'bg-destructive text-destructive-foreground hover:bg-destructive/80'
                : 'bg-primary text-primary-foreground hover:bg-primary/80'
            }`}
          >
            {isFollowing ? 'Unfollow' : 'Follow'}
          </button>
          <button
            onClick={onClose}
            className="rounded bg-muted px-2 py-0.5 text-[10px] text-muted-foreground hover:text-foreground"
          >
            Close
          </button>
        </div>
      </div>

      <div className="mt-2 grid grid-cols-4 gap-x-4 gap-y-1 text-xs">
        {/* Bars */}
        <div className="col-span-2">
          <div className="flex items-center gap-1">
            <span className="w-12 text-muted-foreground">Energy</span>
            <div className="h-2 flex-1 rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-yellow-500"
                style={{ width: `${Math.max(0, Math.min(100, agent.energy * 2))}%` }}
              />
            </div>
            <span className="w-8 text-right font-mono">{agent.energy}</span>
          </div>
        </div>
        <div className="col-span-2">
          <div className="flex items-center gap-1">
            <span className="w-12 text-muted-foreground">Health</span>
            <div className="h-2 flex-1 rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-green-500"
                style={{ width: `${Math.max(0, Math.min(100, agent.health * 2))}%` }}
              />
            </div>
            <span className="w-8 text-right font-mono">{agent.health}</span>
          </div>
        </div>

        {/* Stats */}
        <div>
          <span className="text-muted-foreground">STR</span>{' '}
          <span className="font-mono">{agent.strength}</span>
        </div>
        <div>
          <span className="text-muted-foreground">SPD</span>{' '}
          <span className="font-mono">{agent.speed}</span>
        </div>
        <div>
          <span className="text-muted-foreground">VIS</span>{' '}
          <span className="font-mono">{agent.vision}</span>
        </div>
        <div>
          <span className="text-muted-foreground">CHA</span>{' '}
          <span className="font-mono">{agent.charisma}</span>
        </div>

        {/* Position & info */}
        <div>
          <span className="text-muted-foreground">Pos</span>{' '}
          <span className="font-mono">
            ({agent.x},{agent.y})
          </span>
        </div>
        <div>
          <span className="text-muted-foreground">Alive</span>{' '}
          <span className="font-mono">{ticksAlive.toString()}</span>
        </div>
        <div>
          <span className="text-muted-foreground">Kills</span>{' '}
          <span className="font-mono">{agent.kills}</span>
        </div>
        <div>
          <span className="text-muted-foreground">Kids</span>{' '}
          <span className="font-mono">{agent.offspringCount}</span>
        </div>
      </div>

      {/* Personality */}
      {agent.drive && (
        <div className="mt-2 flex flex-wrap items-center gap-1">
          <Badge variant="outline" className="text-[10px]">
            {agent.drive}
          </Badge>
          {agent.primaryValue && (
            <Badge variant="secondary" className="text-[10px]">
              {agent.primaryValue}
            </Badge>
          )}
          {agent.secondaryValue && (
            <Badge variant="secondary" className="text-[10px]">
              {agent.secondaryValue}
            </Badge>
          )}
          {agent.aggression != null && (
            <span className="ml-2 text-[10px] text-muted-foreground">
              AGG {agent.aggression} | TRS {agent.trust ?? '—'} | CUR {agent.curiosity ?? '—'} | GEN {agent.generosity ?? '—'} | SOC {agent.sociability ?? '—'}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
