import { useEffect, useRef, useState } from 'react';

interface PopulationGraphProps {
  currentPopulation: number;
  currentTick: bigint;
  season: string;
}

const MAX_DATA_POINTS = 120;
const GRAPH_WIDTH = 200;
const GRAPH_HEIGHT = 60;

const SEASON_COLORS: Record<string, string> = {
  spring: '#90ee90',
  summer: '#ffd700',
  autumn: '#cd853f',
  winter: '#add8e6',
};

export function PopulationGraph({ currentPopulation, currentTick, season }: PopulationGraphProps) {
  const [dataPoints, setDataPoints] = useState<number[]>([]);
  const [seasonMarkers, setSeasonMarkers] = useState<{ idx: number; season: string }[]>([]);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const lastSeasonRef = useRef(season);
  const lastTickRef = useRef<bigint>(-1n);

  // Sample exactly once per world tick so the x-axis has real time meaning
  useEffect(() => {
    if (currentTick === lastTickRef.current) return;
    lastTickRef.current = currentTick;

    setDataPoints((prev) => {
      const next = [...prev, currentPopulation].slice(-MAX_DATA_POINTS);
      if (season !== lastSeasonRef.current) {
        lastSeasonRef.current = season;
        setSeasonMarkers((markers) =>
          [...markers, { idx: next.length - 1, season }].slice(-20),
        );
      }
      return next;
    });
  }, [currentTick, currentPopulation, season]);

  // Draw the graph
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, GRAPH_WIDTH, GRAPH_HEIGHT);

    // Background
    ctx.fillStyle = '#0a0a1a';
    ctx.fillRect(0, 0, GRAPH_WIDTH, GRAPH_HEIGHT);

    if (dataPoints.length < 2) return;

    const max = Math.max(...dataPoints, 1);
    const stepX = GRAPH_WIDTH / (MAX_DATA_POINTS - 1);

    // Season markers
    const offset = Math.max(0, dataPoints.length - MAX_DATA_POINTS);
    for (const marker of seasonMarkers) {
      const adjustedIdx = marker.idx - offset;
      if (adjustedIdx < 0 || adjustedIdx >= MAX_DATA_POINTS) continue;
      const x = adjustedIdx * stepX;
      ctx.strokeStyle = SEASON_COLORS[marker.season] ?? '#666';
      ctx.globalAlpha = 0.3;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, GRAPH_HEIGHT);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Population line
    ctx.strokeStyle = '#00cc88';
    ctx.lineWidth = 1.5;
    ctx.beginPath();

    const visiblePoints = dataPoints.slice(-MAX_DATA_POINTS);
    for (let i = 0; i < visiblePoints.length; i++) {
      const x = i * stepX;
      const y = GRAPH_HEIGHT - (visiblePoints[i] / max) * (GRAPH_HEIGHT - 4) - 2;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }, [dataPoints, seasonMarkers]);

  return (
    <div className="rounded border border-border bg-background/80 p-1 backdrop-blur">
      <div className="mb-1 flex items-center justify-between">
        <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
          Population
        </span>
        <span className="font-mono text-xs font-semibold text-foreground">{currentPopulation}</span>
      </div>
      <canvas ref={canvasRef} width={GRAPH_WIDTH} height={GRAPH_HEIGHT} />
    </div>
  );
}
