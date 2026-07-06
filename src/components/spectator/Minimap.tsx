import { useEffect, useRef, useMemo } from 'react';
import { TILE_COLORS } from '@/lib/colors';

interface MinimapProps {
  tiles: { x: number; y: number; tileType: string }[];
  agents: { x: number; y: number }[];
  viewportBounds?: { x: number; y: number; width: number; height: number };
  onJump?: (x: number, y: number) => void;
}

const MINIMAP_SIZE = 160;

const REDRAW_INTERVAL_MS = 500;

export function Minimap({ tiles, agents, viewportBounds, onJump }: MinimapProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const lastDrawRef = useRef(0);
  const pendingDrawRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const bounds = useMemo(() => {
    if (tiles.length === 0) return { minX: 0, maxX: 0, minY: 0, maxY: 0 };
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const t of tiles) {
      if (t.x < minX) minX = t.x;
      if (t.x > maxX) maxX = t.x;
      if (t.y < minY) minY = t.y;
      if (t.y > maxY) maxY = t.y;
    }
    return { minX, maxX, minY, maxY };
  }, [tiles]);

  useEffect(() => {
    const draw = () => {
      lastDrawRef.current = Date.now();
      const canvas = canvasRef.current;
      if (!canvas) return;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const worldW = bounds.maxX - bounds.minX + 1;
      const worldH = bounds.maxY - bounds.minY + 1;
      if (worldW <= 0 || worldH <= 0) return;

      const scale = Math.min(MINIMAP_SIZE / worldW, MINIMAP_SIZE / worldH);

      ctx.clearRect(0, 0, MINIMAP_SIZE, MINIMAP_SIZE);

      // Draw water background
      ctx.fillStyle = '#0a0a1a';
      ctx.fillRect(0, 0, MINIMAP_SIZE, MINIMAP_SIZE);

      // Draw tiles
      for (const tile of tiles) {
        const px = (tile.x - bounds.minX) * scale;
        const py = (tile.y - bounds.minY) * scale;
        const color = TILE_COLORS[tile.tileType] ?? 0x333333;
        ctx.fillStyle = `#${color.toString(16).padStart(6, '0')}`;
        ctx.fillRect(px, py, Math.max(1, scale), Math.max(1, scale));
      }

      // Draw agents as white dots
      ctx.fillStyle = '#ffffff';
      for (const agent of agents) {
        const px = (agent.x - bounds.minX) * scale;
        const py = (agent.y - bounds.minY) * scale;
        ctx.fillRect(px, py, Math.max(1, scale * 2), Math.max(1, scale * 2));
      }

      // Draw viewport rectangle
      if (viewportBounds) {
        const vx = (viewportBounds.x / 16 - bounds.minX) * scale;
        const vy = (viewportBounds.y / 16 - bounds.minY) * scale;
        const vw = (viewportBounds.width / 16) * scale;
        const vh = (viewportBounds.height / 16) * scale;
        ctx.strokeStyle = '#ffcc00';
        ctx.lineWidth = 1;
        ctx.strokeRect(vx, vy, vw, vh);
      }
    };

    // Throttle: row updates arrive many times per tick; a 2Hz minimap is
    // plenty and avoids thousands of fillRects per second.
    const elapsed = Date.now() - lastDrawRef.current;
    if (elapsed >= REDRAW_INTERVAL_MS) {
      draw();
    } else {
      if (pendingDrawRef.current) clearTimeout(pendingDrawRef.current);
      pendingDrawRef.current = setTimeout(draw, REDRAW_INTERVAL_MS - elapsed);
    }
    return () => {
      if (pendingDrawRef.current) {
        clearTimeout(pendingDrawRef.current);
        pendingDrawRef.current = null;
      }
    };
  }, [tiles, agents, viewportBounds, bounds]);

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!onJump) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const cx = e.clientX - rect.left;
    const cy = e.clientY - rect.top;

    const worldW = bounds.maxX - bounds.minX + 1;
    const worldH = bounds.maxY - bounds.minY + 1;
    const scale = Math.min(MINIMAP_SIZE / worldW, MINIMAP_SIZE / worldH);

    const worldX = cx / scale + bounds.minX;
    const worldY = cy / scale + bounds.minY;

    onJump(worldX * 16, worldY * 16);
  };

  return (
    <div className="rounded border border-border bg-background/80 p-1 backdrop-blur">
      <canvas
        ref={canvasRef}
        width={MINIMAP_SIZE}
        height={MINIMAP_SIZE}
        className="cursor-pointer"
        onClick={handleClick}
      />
    </div>
  );
}
