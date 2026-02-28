import { Container, Graphics } from 'pixi.js';
import { TILE_COLORS, FOOD_GLOW, CARRION_COLOR } from '@/lib/colors';

const TILE_SIZE = 16;

export interface TileData {
  id: bigint;
  x: number;
  y: number;
  tileType: string;
  foodAvailable: boolean;
  carrionEnergy: number;
}

/**
 * Renders a chunk of 16x16 tiles as a single Container.
 * Each tile is a colored rectangle based on its tileType.
 */
export class ChunkContainer extends Container {
  private tileGraphics = new Map<string, Graphics>();

  constructor(
    public readonly chunkX: number,
    public readonly chunkY: number,
  ) {
    super();
    this.position.set(chunkX * TILE_SIZE * 16, chunkY * TILE_SIZE * 16);
  }

  setTiles(tiles: TileData[]) {
    // Clear existing
    for (const g of this.tileGraphics.values()) {
      g.destroy();
    }
    this.tileGraphics.clear();
    this.removeChildren();

    for (const tile of tiles) {
      const localX = tile.x - this.chunkX * 16;
      const localY = tile.y - this.chunkY * 16;
      const key = `${localX},${localY}`;

      const g = new Graphics();
      const baseColor = TILE_COLORS[tile.tileType] ?? 0x333333;
      g.rect(localX * TILE_SIZE, localY * TILE_SIZE, TILE_SIZE, TILE_SIZE);
      g.fill(baseColor);

      // Food glow overlay
      if (tile.foodAvailable) {
        g.rect(
          localX * TILE_SIZE + 2,
          localY * TILE_SIZE + 2,
          TILE_SIZE - 4,
          TILE_SIZE - 4,
        );
        g.fill({ color: FOOD_GLOW, alpha: 0.3 });
      }

      // Carrion indicator
      if (tile.carrionEnergy > 0) {
        g.circle(
          localX * TILE_SIZE + TILE_SIZE / 2,
          localY * TILE_SIZE + TILE_SIZE / 2,
          3,
        );
        g.fill({ color: CARRION_COLOR, alpha: 0.6 });
      }

      this.addChild(g);
      this.tileGraphics.set(key, g);
    }
  }

  updateTile(tile: TileData) {
    const localX = tile.x - this.chunkX * 16;
    const localY = tile.y - this.chunkY * 16;
    const key = `${localX},${localY}`;

    const existing = this.tileGraphics.get(key);
    if (existing) {
      existing.destroy();
      this.removeChild(existing);
    }

    const g = new Graphics();
    const baseColor = TILE_COLORS[tile.tileType] ?? 0x333333;
    g.rect(localX * TILE_SIZE, localY * TILE_SIZE, TILE_SIZE, TILE_SIZE);
    g.fill(baseColor);

    if (tile.foodAvailable) {
      g.rect(
        localX * TILE_SIZE + 2,
        localY * TILE_SIZE + 2,
        TILE_SIZE - 4,
        TILE_SIZE - 4,
      );
      g.fill({ color: FOOD_GLOW, alpha: 0.3 });
    }

    if (tile.carrionEnergy > 0) {
      g.circle(
        localX * TILE_SIZE + TILE_SIZE / 2,
        localY * TILE_SIZE + TILE_SIZE / 2,
        3,
      );
      g.fill({ color: CARRION_COLOR, alpha: 0.6 });
    }

    this.addChild(g);
    this.tileGraphics.set(key, g);
  }
}
