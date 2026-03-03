import { createFileRoute } from '@tanstack/react-router';
import { lazy, Suspense, useMemo, useRef, useEffect, useState, useCallback } from 'react';
import { useSpacetimeDBQuery } from 'spacetimedb/tanstack';
import { tables } from '@/module_bindings';
import type { PixiCanvasElement, PixiCanvasHandle } from '@/components/map/PixiCanvas';
import type { TileData } from '@/components/map/TileRenderer';
import type { AgentData } from '@/components/map/AgentRenderer';
import { DevErrorFallback } from '@/components/DevErrorFallback';

const PixiCanvas = lazy(() =>
  import('@/components/map/PixiCanvas').then((m) => ({ default: m.PixiCanvas }))
);
import { eventStore } from '@/lib/event-store';
import { EventLog } from '@/components/spectator/EventLog';
import { SignalStream } from '@/components/spectator/SignalStream';
import { LeaderboardPanel } from '@/components/spectator/LeaderboardPanel';
import { AgentInspector } from '@/components/spectator/AgentInspector';
import { Minimap } from '@/components/spectator/Minimap';
import { PopulationGraph } from '@/components/spectator/PopulationGraph';
import { TileInfoPanel } from '@/components/spectator/TileInfoPanel';

export const Route = createFileRoute('/watch')({
  component: WatchPage,
  errorComponent: DevErrorFallback,
});

type SidebarTab = 'events' | 'signals' | 'leaderboard';

function WatchPage() {
  const canvasRef = useRef<HTMLDivElement>(null);
  const pixiRef = useRef<PixiCanvasHandle>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('events');
  const [selectedAgentId, setSelectedAgentId] = useState<bigint | null>(null);
  const [following, setFollowing] = useState(false);
  const [hoveredTile, setHoveredTile] = useState<TileData | null>(null);

  const [tileRows] = useSpacetimeDBQuery(tables.tile);
  const [agentRows] = useSpacetimeDBQuery(tables.agent);
  const [worldStates] = useSpacetimeDBQuery(tables.worldState);

  const world = worldStates.length > 0 ? worldStates[0] : null;

  const tiles: TileData[] = useMemo(
    () =>
      tileRows.map((t) => ({
        id: t.id,
        x: t.x,
        y: t.y,
        tileType: t.tileType,
        foodAvailable: t.foodAvailable,
        carrionEnergy: t.carrionEnergy,
      })),
    [tileRows],
  );

  const agents: AgentData[] = useMemo(
    () =>
      agentRows.map((a) => ({
        id: a.id,
        name: a.name,
        x: a.x,
        y: a.y,
        energy: a.energy,
        health: a.health,
        strength: a.strength,
        speed: a.speed,
        vision: a.vision,
        charisma: a.charisma,
        generation: a.generation,
        npcType: a.npcType ?? undefined,
      })),
    [agentRows],
  );

  const dayNight = world?.dayNight ?? 'day';
  const season = world?.season ?? 'spring';
  const currentTick = world?.currentTick ?? 0n;

  const selectedAgent = useMemo(() => {
    if (!selectedAgentId) return null;
    return agentRows.find((a) => a.id === selectedAgentId) ?? null;
  }, [agentRows, selectedAgentId]);

  // Subscribe to event store for visual effects
  useEffect(() => {
    const getEffects = () =>
      (canvasRef.current as PixiCanvasElement | null)?.__pixiEffects;

    const unsubCombat = eventStore.onCombat((event) => {
      getEffects()?.addDamageNumber(event.x, event.y, event.damage);
    });

    const unsubSignal = eventStore.onSignal((event) => {
      getEffects()?.addSignalBubble(event.x, event.y, event.message);
    });

    const unsubDeath = eventStore.onDeath((event) => {
      getEffects()?.addDeathFlash(event.x, event.y);
    });

    const unsubBirth = eventStore.onBirth((event) => {
      getEffects()?.addBirthSparkle(event.x, event.y, event.offspringName);
    });

    return () => {
      unsubCombat();
      unsubSignal();
      unsubDeath();
      unsubBirth();
    };
  }, []);

  // Select an agent (from event log, leaderboard, or map click)
  const handleSelectAgent = useCallback(
    (agentId: bigint) => {
      if (agentId === 0n) {
        // Deselect signal from background click
        setSelectedAgentId(null);
        setFollowing(false);
        return;
      }
      setSelectedAgentId(agentId);
      // Pan camera to the agent, or auto-follow if sprite isn't rendered yet
      const pos = pixiRef.current?.getAgentWorldPos(agentId);
      if (pos) {
        setFollowing(false);
        pixiRef.current?.panTo(pos.x, pos.y);
      } else {
        setFollowing(true);
      }
    },
    [],
  );

  const handleFollow = useCallback(() => {
    setFollowing((prev) => !prev);
  }, []);

  // Camera tracking: when following, re-pan each time agents update
  useEffect(() => {
    if (!following || !selectedAgentId) return;
    const pos = pixiRef.current?.getAgentWorldPos(selectedAgentId);
    if (pos) {
      pixiRef.current?.panTo(pos.x, pos.y);
    }
  }, [following, selectedAgentId, agents]);

  // Escape key → deselect + stop following
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedAgentId(null);
        setFollowing(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div className="flex h-[calc(100vh-4rem)]">
      {/* Main map area */}
      <div className="relative flex-1" ref={canvasRef}>
        <Suspense
          fallback={
            <div className="flex h-full w-full items-center justify-center text-muted-foreground">
              Loading map...
            </div>
          }
        >
          <PixiCanvas
            ref={pixiRef}
            tiles={tiles}
            agents={agents}
            dayNight={dayNight}
            season={season}
            onTileHover={setHoveredTile}
            onAgentClick={handleSelectAgent}
            selectedAgentId={selectedAgentId}
          />
        </Suspense>

        {/* Minimap overlay — bottom-left */}
        <div className="absolute bottom-4 left-4">
          <Minimap tiles={tiles} agents={agents} />
        </div>

        {/* Population graph overlay — top-left */}
        <div className="absolute left-4 top-4">
          <PopulationGraph
            currentPopulation={world?.totalAgentsAlive ?? 0}
            season={season}
          />
        </div>

        {/* World info badge — top-center */}
        <div className="absolute left-1/2 top-4 -translate-x-1/2 rounded bg-background/80 px-3 py-1 text-xs backdrop-blur">
          <span className="font-mono">Tick {currentTick.toString()}</span>
          <span className="mx-2 text-muted-foreground">|</span>
          <span
            className={
              dayNight === 'night' ? 'text-blue-300' : 'text-yellow-300'
            }
          >
            {dayNight}
          </span>
          <span className="mx-2 text-muted-foreground">|</span>
          <span>{season}</span>
          <span className="mx-2 text-muted-foreground">|</span>
          <span>{world?.totalAgentsAlive ?? 0} agents</span>
        </div>

        {/* Tile info overlay — top-right */}
        {hoveredTile && (
          <div className="absolute right-4 top-4">
            <TileInfoPanel tile={hoveredTile} />
          </div>
        )}

        {/* Agent inspector — bottom panel */}
        {selectedAgent && (
          <div className="absolute bottom-0 left-0 right-0">
            <AgentInspector
              agent={{
                id: selectedAgent.id,
                name: selectedAgent.name,
                x: selectedAgent.x,
                y: selectedAgent.y,
                energy: selectedAgent.energy,
                health: selectedAgent.health,
                strength: selectedAgent.strength,
                speed: selectedAgent.speed,
                vision: selectedAgent.vision,
                charisma: selectedAgent.charisma,
                generation: selectedAgent.generation,
                bornTick: selectedAgent.bornTick,
                kills: selectedAgent.kills,
                giftsGivenCount: selectedAgent.giftsGivenCount,
                offspringCount: selectedAgent.offspringCount,
                npcType: selectedAgent.npcType ?? undefined,
                pendingAction: selectedAgent.pendingAction ?? undefined,
                drive: selectedAgent.drive,
                primaryValue: selectedAgent.primaryValue,
                secondaryValue: selectedAgent.secondaryValue,
                aggression: selectedAgent.aggression,
                trust: selectedAgent.trust,
                curiosity: selectedAgent.curiosity,
                generosity: selectedAgent.generosity,
                sociability: selectedAgent.sociability,
              }}
              currentTick={currentTick}
              isFollowing={following}
              onFollow={handleFollow}
              onClose={() => {
                setSelectedAgentId(null);
                setFollowing(false);
              }}
            />
          </div>
        )}
      </div>

      {/* Sidebar */}
      {sidebarOpen ? (
        <div className="flex w-72 flex-col border-l border-border bg-background">
          {/* Sidebar tabs */}
          <div className="flex border-b border-border">
            {(['events', 'signals', 'leaderboard'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setSidebarTab(tab)}
                className={`flex-1 px-2 py-2 text-[11px] font-medium capitalize transition-colors ${
                  sidebarTab === tab
                    ? 'border-b-2 border-primary text-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {tab}
              </button>
            ))}
            <button
              onClick={() => setSidebarOpen(false)}
              className="px-2 text-muted-foreground hover:text-foreground"
              title="Close sidebar"
            >
              &raquo;
            </button>
          </div>

          {/* Sidebar content */}
          <div className="flex-1 overflow-hidden">
            {sidebarTab === 'events' && <EventLog onSelectAgent={handleSelectAgent} />}
            {sidebarTab === 'signals' && <SignalStream />}
            {sidebarTab === 'leaderboard' && <LeaderboardPanel onSelectAgent={handleSelectAgent} />}
          </div>
        </div>
      ) : (
        <button
          onClick={() => setSidebarOpen(true)}
          className="border-l border-border bg-background px-2 text-muted-foreground hover:text-foreground"
          title="Open sidebar"
        >
          &laquo;
        </button>
      )}
    </div>
  );
}
