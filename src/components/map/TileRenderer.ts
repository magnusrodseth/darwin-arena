import { Container, Graphics, Text, TextStyle } from 'pixi.js';
import { FOOD_GLOW, CARRION_COLOR } from '@/lib/colors';

const TILE_SIZE = 16;

export interface TileData {
  id: bigint;
  x: number;
  y: number;
  tileType: string;
  foodAvailable: boolean;
  carrionEnergy: number;
}

// Emoji tiles for each terrain type
const TILE_EMOJI: Record<string, string> = {
  grass: '🟩',
  plains: '🟩',
  forest: '🌲',
  water: '🌊',
  shallow_water: '💧',
  cave: '⛰️',
  mountain: '⛰️',
  desert: '🟨',
};

const EMOJI_STYLE = new TextStyle({
  fontSize: TILE_SIZE,
  align: 'center',
});

/**
 * Renders a chunk of 16x16 tiles as a single Container.
 * Each tile is rendered as an emoji based on its tileType.
 */
export class ChunkContainer extends Container {
  private tileGraphics = new Map<string, Container>();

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

      const container = new Container();
      container.position.set(localX * TILE_SIZE, localY * TILE_SIZE);

      // Tile emoji
      const emoji = TILE_EMOJI[tile.tileType] ?? '❓';
      const text = new Text({ text: emoji, style: EMOJI_STYLE });
      text.anchor.set(0.5, 0.5);
      text.position.set(TILE_SIZE / 2, TILE_SIZE / 2);
      container.addChild(text);

      // Food glow overlay
      if (tile.foodAvailable) {
        const glow = new Graphics();
        glow.rect(2, 2, TILE_SIZE - 4, TILE_SIZE - 4);
        glow.fill({ color: FOOD_GLOW, alpha: 0.3 });
        container.addChild(glow);
      }

      // Carrion indicator
      if (tile.carrionEnergy > 0) {
        const carrion = new Graphics();
        carrion.circle(TILE_SIZE / 2, TILE_SIZE / 2, 3);
        carrion.fill({ color: CARRION_COLOR, alpha: 0.6 });
        container.addChild(carrion);
      }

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

    const container = new Container();
    container.position.set(localX * TILE_SIZE, localY * TILE_SIZE);

    // Tile emoji
    const emoji = TILE_EMOJI[tile.tileType] ?? '❓';
    const text = new Text({ text: emoji, style: EMOJI_STYLE });
    text.anchor.set(0.5, 0.5);
    text.position.set(TILE_SIZE / 2, TILE_SIZE / 2);
    container.addChild(text);

    if (tile.foodAvailable) {
      const glow = new Graphics();
      glow.rect(2, 2, TILE_SIZE - 4, TILE_SIZE - 4);
      glow.fill({ color: FOOD_GLOW, alpha: 0.3 });
      container.addChild(glow);
    }

    if (tile.carrionEnergy > 0) {
      const carrion = new Graphics();
      carrion.circle(TILE_SIZE / 2, TILE_SIZE / 2, 3);
      carrion.fill({ color: CARRION_COLOR, alpha: 0.6 });
      container.addChild(carrion);
    }

    this.addChild(container);
    this.tileGraphics.set(key, container);
  }
}
