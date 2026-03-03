import { Container, type Texture } from 'pixi.js';
import { Viewport } from 'pixi-viewport';
import { ChunkContainer, type TileData } from './TileRenderer';
import type { TileTextureMap } from './TileTextures';

const TILE_SIZE = 16;
const CHUNK_TILES = 16;
const CHUNK_PX = TILE_SIZE * CHUNK_TILES; // 256px per chunk

/**
 * Manages chunk-based tile rendering.
 * Only chunks visible in the viewport are rendered.
 * Chunks are loaded/unloaded as the camera pans.
 */
export class ChunkManager {
  private chunks = new Map<string, ChunkContainer>();
  private tilesByChunk = new Map<string, TileData[]>();
  readonly container: Container;

  constructor(
    private tileTextures: TileTextureMap,
    private foodTextures: Texture[],
  ) {
    this.container = new Container();
  }

  /** Index all tile data by chunk for fast lookups */
  setAllTiles(tiles: TileData[]) {
    this.tilesByChunk.clear();
    for (const tile of tiles) {
      const cx = Math.floor(tile.x / CHUNK_TILES);
      const cy = Math.floor(tile.y / CHUNK_TILES);
      const key = `${cx},${cy}`;
      let arr = this.tilesByChunk.get(key);
      if (!arr) {
        arr = [];
        this.tilesByChunk.set(key, arr);
      }
      arr.push(tile);
    }
  }

  /** Update a single tile (from SpacetimeDB subscription update) */
  updateTile(tile: TileData) {
    const cx = Math.floor(tile.x / CHUNK_TILES);
    const cy = Math.floor(tile.y / CHUNK_TILES);
    const key = `${cx},${cy}`;

    // Update in tilesByChunk cache
    let arr = this.tilesByChunk.get(key);
    if (!arr) {
      arr = [];
      this.tilesByChunk.set(key, arr);
    }
    const idx = arr.findIndex((t) => t.x === tile.x && t.y === tile.y);
    if (idx >= 0) {
      arr[idx] = tile;
    } else {
      arr.push(tile);
    }

    // If chunk is loaded, update its visual
    const chunk = this.chunks.get(key);
    if (chunk) {
      chunk.updateTile(tile);
    }
  }

  /** Recalculate which chunks are visible and load/unload accordingly */
  updateVisibleChunks(viewport: Viewport) {
    const bounds = viewport.getVisibleBounds();

    const minCX = Math.floor(bounds.x / CHUNK_PX) - 1;
    const maxCX = Math.ceil((bounds.x + bounds.width) / CHUNK_PX) + 1;
    const minCY = Math.floor(bounds.y / CHUNK_PX) - 1;
    const maxCY = Math.ceil((bounds.y + bounds.height) / CHUNK_PX) + 1;

    const visibleKeys = new Set<string>();

    // Load visible chunks
    for (let cx = minCX; cx <= maxCX; cx++) {
      for (let cy = minCY; cy <= maxCY; cy++) {
        const key = `${cx},${cy}`;
        visibleKeys.add(key);

        if (!this.chunks.has(key)) {
          const tiles = this.tilesByChunk.get(key);
          if (tiles && tiles.length > 0) {
            const chunk = new ChunkContainer(cx, cy, this.tileTextures, this.foodTextures);
            chunk.setTiles(tiles);
            this.chunks.set(key, chunk);
            this.container.addChild(chunk);
          }
        }
      }
    }

    // Unload non-visible chunks
    for (const [key, chunk] of this.chunks) {
      if (!visibleKeys.has(key)) {
        this.container.removeChild(chunk);
        chunk.destroy({ children: true });
        this.chunks.delete(key);
      }
    }
  }

  /** Remove all chunks */
  destroy() {
    for (const chunk of this.chunks.values()) {
      chunk.destroy({ children: true });
    }
    this.chunks.clear();
    this.tilesByChunk.clear();
    this.container.destroy({ children: true });
  }
}
