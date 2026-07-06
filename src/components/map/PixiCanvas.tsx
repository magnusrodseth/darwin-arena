import { useEffect, useRef, useState, useCallback, forwardRef, useImperativeHandle } from 'react';
import { Application, Assets, TilingSprite } from 'pixi.js';
import { Viewport } from 'pixi-viewport';
import { ChunkManager } from './ChunkManager';
import { AgentRenderer, type AgentData } from './AgentRenderer';
import { EffectRenderer } from './EffectRenderer';
import { OverlayRenderer } from './OverlayRenderer';
import type { TileData } from './TileRenderer';
import { loadTileTextures, tileTextureUrls } from './TileTextures';
import { loadAnimalTextures, animalTextureUrls } from './AnimalTextures';
import { loadFoodTextures, foodTextureUrls } from './FoodTextures';

const TILE_SIZE = 16;

export interface ViewportBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PixiCanvasHandle {
  panTo(worldX: number, worldY: number): void;
  getAgentWorldPos(id: bigint): { x: number; y: number } | null;
  // Transient visual effects, driven by event-table callbacks
  addDamageNumber(x: number, y: number, damage: number): void;
  addSignalBubble(x: number, y: number, message: string): void;
  addDeathFlash(x: number, y: number): void;
  addBirthSparkle(x: number, y: number, name: string): void;
}

interface PixiCanvasProps {
  tiles: TileData[];
  agents: AgentData[];
  dayNight: string;
  season: string;
  onTileHover?: (tile: TileData | null) => void;
  onAgentClick?: (agentId: bigint) => void;
  onViewportChange?: (bounds: ViewportBounds) => void;
  selectedAgentId?: bigint | null;
}

/**
 * React component that mounts a PixiJS Application with:
 * - pixi-viewport for pan/zoom
 * - Chunk-based tile rendering
 * - Agent sprite rendering with interpolation
 * - Effect layer for transient visual effects
 * - Day/night and season overlays
 */
export const PixiCanvas = forwardRef<PixiCanvasHandle, PixiCanvasProps>(function PixiCanvas(
  { tiles, agents, dayNight, season, onTileHover, onAgentClick, onViewportChange, selectedAgentId },
  ref,
) {
  const containerRef = useRef<HTMLDivElement>(null);
  const appRef = useRef<Application | null>(null);
  const viewportRef = useRef<Viewport | null>(null);
  const chunkManagerRef = useRef<ChunkManager | null>(null);
  const agentRendererRef = useRef<AgentRenderer | null>(null);
  const effectRendererRef = useRef<EffectRenderer | null>(null);
  const overlayRendererRef = useRef<OverlayRenderer | null>(null);
  const readyRef = useRef(false);
  // State mirror of readyRef: re-runs the data effects once init completes,
  // so props that arrived during async init (initial tiles, current
  // day/night) are applied instead of silently skipped.
  const [pixiReady, setPixiReady] = useState(false);
  const onTileHoverRef = useRef(onTileHover);
  const tileMapRef = useRef<Map<string, TileData>>(new Map());

  const onAgentClickRef = useRef(onAgentClick);
  const onViewportChangeRef = useRef(onViewportChange);

  // Keep callback refs in sync
  onTileHoverRef.current = onTileHover;
  onAgentClickRef.current = onAgentClick;
  onViewportChangeRef.current = onViewportChange;

  // Imperative handle: camera control, agent lookup, and visual effects.
  useImperativeHandle(ref, () => ({
    panTo(worldX: number, worldY: number) {
      const vp = viewportRef.current;
      if (!vp) return;
      const targetScale = Math.max(vp.scale.x, 1.5);
      vp.animate({
        position: { x: worldX, y: worldY },
        scale: targetScale,
        time: 400,
      });
    },
    getAgentWorldPos(id: bigint) {
      return agentRendererRef.current?.getAgentWorldPos(id) ?? null;
    },
    addDamageNumber(x: number, y: number, damage: number) {
      effectRendererRef.current?.addDamageNumber(x, y, damage);
    },
    addSignalBubble(x: number, y: number, message: string) {
      effectRendererRef.current?.addSignalBubble(x, y, message);
    },
    addDeathFlash(x: number, y: number) {
      effectRendererRef.current?.addDeathFlash(x, y);
    },
    addBirthSparkle(x: number, y: number, name: string) {
      effectRendererRef.current?.addBirthSparkle(x, y, name);
    },
  }), []);

  // Initialize PixiJS application
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let mounted = true;
    const app = new Application();

    app
      .init({
        background: 0x001a2e, // Deep ocean blue (darker than previous)
        resizeTo: container,
        antialias: false,
        resolution: window.devicePixelRatio || 1,
        autoDensity: true,
      })
      .then(async () => {
        if (!mounted || !container) {
          app.destroy(true, { children: true, texture: true });
          return;
        }

        const [tileTextures, animalTextures, foodTextures] = await Promise.all([
          loadTileTextures(),
          loadAnimalTextures(),
          loadFoodTextures(),
        ]);
        if (!mounted) {
          app.destroy(true, { children: true, texture: true });
          return;
        }

        appRef.current = app;
        container.appendChild(app.canvas);

        // Create viewport first so we can reference it in the bg sync callback
        const viewport = new Viewport({
          screenWidth: app.screen.width,
          screenHeight: app.screen.height,
          worldWidth: 4000,
          worldHeight: 4000,
          events: app.renderer.events,
        });

        viewport
          .drag()
          .pinch()
          .wheel({ smooth: 3 })
          .decelerate()
          .clampZoom({ minScale: 0.02, maxScale: 4 });

        viewport.moveCenter(0, 0);

        // Deep water background — screen-filling TilingSprite on the stage
        // (below the viewport). tilePosition and tileScale sync with viewport
        // pan/zoom so the ocean texture scrolls with the world.
        let deepWaterSprite: TilingSprite | null = null;
        if (tileTextures.deep_water) {
          deepWaterSprite = new TilingSprite({
            texture: tileTextures.deep_water,
            width: app.screen.width,
            height: app.screen.height,
          });
          app.stage.addChild(deepWaterSprite);

          // Resize with the canvas
          app.renderer.on('resize', (w: number, h: number) => {
            if (deepWaterSprite) {
              deepWaterSprite.width = w;
              deepWaterSprite.height = h;
            }
          });
        }

        app.stage.addChild(viewport);
        viewportRef.current = viewport;

        // Create renderers
        const chunkManager = new ChunkManager(tileTextures, foodTextures);
        const agentRenderer = new AgentRenderer(animalTextures);
        const effectRenderer = new EffectRenderer();
        const overlayRenderer = new OverlayRenderer(
          app.screen.width,
          app.screen.height,
        );

        // Scene hierarchy inside viewport
        viewport.addChild(chunkManager.container); // tile layer
        viewport.addChild(agentRenderer.container); // agent layer
        viewport.addChild(effectRenderer.container); // effect layer

        // Overlays sit on stage (not viewport) so they cover the whole screen
        app.stage.addChild(overlayRenderer.nightOverlay);
        app.stage.addChild(overlayRenderer.seasonOverlay);

        chunkManagerRef.current = chunkManager;
        agentRendererRef.current = agentRenderer;
        effectRendererRef.current = effectRenderer;
        overlayRendererRef.current = overlayRenderer;

        // Wire agent click callback
        agentRenderer.setOnAgentClick((agentId) => {
          onAgentClickRef.current?.(agentId);
        });

        // Deselect on background click — pixi-viewport fires 'clicked' for
        // click-without-drag. Agent pointerdown calls stopPropagation, so
        // viewport won't fire 'clicked' for clicks on agent sprites.
        viewport.on('clicked', () => {
          onAgentClickRef.current?.(0n); // 0n signals deselect
        });

        // Viewport movement → update visible chunks + sync background
        const onViewportMoved = () => {
          chunkManager.updateVisibleChunks(viewport);
          updateZoomLevels(viewport, agentRenderer);
          syncDeepWater(viewport, deepWaterSprite);
          onViewportChangeRef.current?.({
            x: viewport.left,
            y: viewport.top,
            width: viewport.worldScreenWidth,
            height: viewport.worldScreenHeight,
          });
        };
        viewport.on('moved', onViewportMoved);
        viewport.on('zoomed', onViewportMoved);
        syncDeepWater(viewport, deepWaterSprite); // Initial sync
        onViewportMoved();

        // Ticker for animations
        app.ticker.add((ticker) => {
          const dtMs = ticker.deltaMS;
          agentRenderer.tick(dtMs);
          effectRenderer.tick(dtMs);
          overlayRenderer.tick(dtMs);
        });

        // Tile hover tracking
        const onPointerMove = (event: { global: { x: number; y: number } }) => {
          const world = viewport.toWorld(event.global.x, event.global.y);
          const tileX = Math.floor(world.x / TILE_SIZE);
          const tileY = Math.floor(world.y / TILE_SIZE);
          const key = `${tileX},${tileY}`;
          const tile = tileMapRef.current.get(key) ?? null;
          onTileHoverRef.current?.(tile);
        };
        const onPointerLeave = () => {
          onTileHoverRef.current?.(null);
        };
        viewport.on('pointermove', onPointerMove);
        viewport.on('pointerleave', onPointerLeave);

        readyRef.current = true;
        setPixiReady(true);
      });

    return () => {
      mounted = false;
      readyRef.current = false;

      chunkManagerRef.current?.destroy();
      agentRendererRef.current?.destroy();
      effectRendererRef.current?.destroy();
      overlayRendererRef.current?.destroy();
      chunkManagerRef.current = null;
      agentRendererRef.current = null;
      effectRendererRef.current = null;
      overlayRendererRef.current = null;
      viewportRef.current = null;

      // Unload every texture sheet this canvas loaded, not just the tileset,
      // so route navigations don't leak GPU memory.
      for (const url of [
        ...tileTextureUrls,
        ...animalTextureUrls,
        ...foodTextureUrls,
      ]) {
        Assets.unload(url).catch(() => {});
      }

      // Only destroy if init() completed — otherwise ResizePlugin._cancelResize
      // hasn't been assigned yet and destroy() will throw.
      if (appRef.current) {
        appRef.current.destroy(true, { children: true, texture: true });
        appRef.current = null;
      }
    };
  }, []);

  // Update tiles when data changes
  useEffect(() => {
    // Always keep tileMap in sync (even before pixi is ready)
    const map = new Map<string, TileData>();
    for (const t of tiles) {
      map.set(`${t.x},${t.y}`, t);
    }
    tileMapRef.current = map;

    if (!readyRef.current || !chunkManagerRef.current || !viewportRef.current)
      return;
    chunkManagerRef.current.setAllTiles(tiles);
    chunkManagerRef.current.updateVisibleChunks(viewportRef.current);
  }, [tiles, pixiReady]);

  // Update agents when data changes
  useEffect(() => {
    if (!readyRef.current || !agentRendererRef.current) return;
    agentRendererRef.current.setAgents(agents);
  }, [agents, pixiReady]);

  // Update overlays
  useEffect(() => {
    if (!overlayRendererRef.current) return;
    overlayRendererRef.current.setDayNight(dayNight);
  }, [dayNight, pixiReady]);

  useEffect(() => {
    if (!overlayRendererRef.current) return;
    overlayRendererRef.current.setSeason(season);
  }, [season, pixiReady]);

  // Sync selected agent into AgentRenderer
  useEffect(() => {
    agentRendererRef.current?.setSelectedAgent(selectedAgentId ?? null);
  }, [selectedAgentId, pixiReady]);

  const resetView = useCallback(() => {
    viewportRef.current?.animate({
      position: { x: 0, y: 0 },
      scale: 1,
      time: 500,
    });
  }, []);

  return (
    <div className="relative h-full w-full">
      <div ref={containerRef} className="h-full w-full" />
      <div className="absolute bottom-4 right-4 flex gap-2">
        <button
          onClick={() => viewportRef.current?.zoomPercent(0.5, true)}
          className="rounded bg-background/80 px-3 py-1 text-sm text-foreground backdrop-blur hover:bg-background"
        >
          +
        </button>
        <button
          onClick={() => viewportRef.current?.zoomPercent(-0.3, true)}
          className="rounded bg-background/80 px-3 py-1 text-sm text-foreground backdrop-blur hover:bg-background"
        >
          -
        </button>
        <button
          onClick={resetView}
          className="rounded bg-background/80 px-3 py-1 text-sm text-foreground backdrop-blur hover:bg-background"
        >
          Reset
        </button>
      </div>
    </div>
  );
});

/**
 * Sync the deep water background TilingSprite with viewport pan/zoom so the
 * ocean texture appears to scroll with the world at the correct scale.
 */
function syncDeepWater(viewport: Viewport, sprite: TilingSprite | null) {
  if (!sprite) return;
  const scale = viewport.scale.x;
  // World-origin in screen coordinates
  const origin = viewport.toScreen(0, 0);
  // Tile size in screen pixels at current zoom
  const ts = TILE_SIZE * scale;
  sprite.tileScale.set(scale, scale);
  // Use modulo to keep tilePosition in [0, ts) so PixiJS tiles correctly
  sprite.tilePosition.set(((origin.x % ts) + ts) % ts, ((origin.y % ts) + ts) % ts);
}

/** Adjust rendering detail based on zoom level */
function updateZoomLevels(viewport: Viewport, agentRenderer: AgentRenderer) {
  const scale = viewport.scale.x;

  if (scale < 0.5) {
    // World/continent view — agents as dots, no labels
    agentRenderer.setDotMode(true);
    agentRenderer.setLabelVisibility(false);
  } else if (scale < 1.5) {
    // Local view — full sprites, no labels
    agentRenderer.setDotMode(false);
    agentRenderer.setLabelVisibility(false);
  } else {
    // Agent view — full detail with labels
    agentRenderer.setDotMode(false);
    agentRenderer.setLabelVisibility(true);
  }
}
