import type { TileData } from '@/components/map/TileRenderer';

const TERRAIN_META: Record<string, { icon: string; label: string }> = {
  plains: { icon: '🌾', label: 'Plains' },
  forest: { icon: '🌲', label: 'Forest' },
  mountain: { icon: '⛰️', label: 'Mountain' },
  cave: { icon: '🕳️', label: 'Cave' },
  desert: { icon: '🏜️', label: 'Desert' },
  shallow_water: { icon: '🌊', label: 'Shallow Water' },
};

export function TileInfoPanel({ tile }: { tile: TileData }) {
  const terrain = TERRAIN_META[tile.tileType] ?? {
    icon: '❓',
    label: tile.tileType,
  };

  return (
    <div className="rounded bg-background/80 px-3 py-2 text-xs backdrop-blur">
      <div className="flex items-center gap-1.5 font-medium">
        <span>{terrain.icon}</span>
        <span>{terrain.label}</span>
        <span className="ml-auto font-mono text-muted-foreground">
          ({tile.x}, {tile.y})
        </span>
      </div>
      <div className="mt-1 flex items-center gap-3 text-muted-foreground">
        <span>
          <span
            className={
              tile.foodAvailable ? 'text-green-400' : 'text-muted-foreground/50'
            }
          >
            ●
          </span>{' '}
          Food
        </span>
        {tile.carrionEnergy > 0 && (
          <span>
            <span className="text-red-400">●</span> Carrion{' '}
            {tile.carrionEnergy}
          </span>
        )}
      </div>
    </div>
  );
}
