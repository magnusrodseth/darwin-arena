import { Container, Graphics, Sprite, type Texture } from 'pixi.js';
import { TILE_COLORS, CARRION_COLOR } from '@/lib/colors';
import type { TileTextureMap } from './TileTextures';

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
 * Each tile is rendered as a sprite from the tileset, with a colored rect fallback.
 */
export class ChunkContainer extends Container {
  private tileGraphics = new Map<string, Container>();

  constructor(
    public readonly chunkX: number,
    public readonly chunkY: number,
    private tileTextures: TileTextureMap,
    private foodTextures: Texture[],
  ) {
    super();
    this.position.set(chunkX * TILE_SIZE * 16, chunkY * TILE_SIZE * 16);
  }

  private createTileDisplay(tile: TileData): Container {
    const container = new Container();

    const tex = this.tileTextures[tile.tileType];
    if (tex) {
      const sprite = new Sprite(tex);
      container.addChild(sprite);
    } else {
      const color = TILE_COLORS[tile.tileType] ?? 0x333333;
      const g = new Graphics();
      g.rect(0, 0, TILE_SIZE, TILE_SIZE);
      g.fill({ color });
      container.addChild(g);
    }

    if (tile.foodAvailable && this.foodTextures.length > 0) {
      // Deterministic fruit selection based on tile position
      const hash = ((tile.x * 2654435761) ^ (tile.y * 2246822519)) >>> 0;
      const idx = hash % this.foodTextures.length;
      const fruit = new Sprite(this.foodTextures[idx]);
      container.addChild(fruit);
    }

    if (tile.carrionEnergy > 0) {
      const carrion = new Graphics();
      carrion.circle(TILE_SIZE / 2, TILE_SIZE / 2, 3);
      carrion.fill({ color: CARRION_COLOR, alpha: 0.6 });
      container.addChild(carrion);
    }

    return container;
  }

  setTiles(tiles: TileData[]) {
    for (const g of this.tileGraphics.values()) {
      g.destroy();
    }
    this.tileGraphics.clear();
    this.removeChildren();

    for (const tile of tiles) {
      const localX = tile.x - this.chunkX * 16;
      const localY = tile.y - this.chunkY * 16;
      const key = `${localX},${localY}`;

      const container = this.createTileDisplay(tile);
      container.position.set(localX * TILE_SIZE, localY * TILE_SIZE);

      this.addChild(container);
      this.tileGraphics.set(key, container);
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

    const container = this.createTileDisplay(tile);
    container.position.set(localX * TILE_SIZE, localY * TILE_SIZE);

    this.addChild(container);
    this.tileGraphics.set(key, container);
  }
}
