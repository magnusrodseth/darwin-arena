import { Assets, Texture, Rectangle } from 'pixi.js';
import tilesetUrl from '@/assets/punyworld-overworld-tileset.png';
import waterSheetUrl from '@/assets/Water+.png';
import pixelArtTilesetUrl from '@/assets/pixel_art_top_down_tileset/tileset/tileset.png';

export { tilesetUrl, pixelArtTilesetUrl };

/** Tile size in the main punyworld tileset and the Water+ sheet. */
const TILE_PX = 16;

/**
 * Tile size in the pixel art top-down tileset (120×216 px, 5×9 grid).
 * This sheet uses 24px tiles, not 16px.
 */
const PIXEL_ART_TILE_PX = 24;

/**
 * Tileset coordinates [col, row] for each terrain type.
 * null = no tileset match, fall back to colored rect.
 * Sourced from the punyworld-overworld-tileset.png (16px tiles).
 */
const TILE_COORDS: Record<string, [number, number] | null> = {
  grass:    [0, 0],
  plains:   [3, 0],
  forest:   [0, 2],
  desert:   [5, 0],
  mountain: null,
  cave:     null, // Sourced from pixel art tileset
};

/**
 * Water+ sheet coordinates [col, row] for deep water only (16px tiles).
 * Regular water and shallow_water are sourced from the pixel art tileset.
 */
const WATER_COORDS: Record<string, [number, number]> = {
  deep_water: [0, 2], // Dark ocean water for TilingSprite background
};

/**
 * Pixel art tileset coordinates [col, row] (24px tiles, 5 cols × 9 rows).
 *
 * Grid layout (verified by pixel extraction):
 *   Rows 0–2: Grass + grass edge/transition tiles
 *   Rows 3–5, cols 0–2: Gray pebbled stone floor (cave)
 *   Row 5, col 3: Light blue water tile (pond/river)
 *   Row 5, col 4: Green lily pads (decorative)
 *   Rows 6–7: Grass variants
 *   Row 8, col 0: Orange dirt/earth
 */
const PIXEL_ART_COORDS: Record<string, [number, number]> = {
  cave:          [1, 4], // Solid gray pebbled stone floor
  water:         [3, 5], // Light blue water tile
  shallow_water: [3, 5], // Same water tile (game logic distinguishes traversability)
};

export type TileTextureMap = Record<string, Texture>;

export async function loadTileTextures(): Promise<TileTextureMap> {
  const [base, waterBase, pixelArtBase] = await Promise.all([
    Assets.load({ src: tilesetUrl, data: { scaleMode: 'nearest' } }),
    Assets.load({ src: waterSheetUrl, data: { scaleMode: 'nearest' } }),
    Assets.load({ src: pixelArtTilesetUrl, data: { scaleMode: 'nearest' } }),
  ]);

  const textures: TileTextureMap = {};

  // Load main tileset textures (16px grid)
  for (const [terrain, coords] of Object.entries(TILE_COORDS)) {
    if (!coords) continue;
    const [col, row] = coords;
    textures[terrain] = new Texture({
      source: base.source,
      frame: new Rectangle(col * TILE_PX, row * TILE_PX, TILE_PX, TILE_PX),
    });
  }

  // Load Water+ sheet textures (16px grid)
  for (const [terrain, [col, row]] of Object.entries(WATER_COORDS)) {
    textures[terrain] = new Texture({
      source: waterBase.source,
      frame: new Rectangle(col * TILE_PX, row * TILE_PX, TILE_PX, TILE_PX),
    });
  }

  // Load pixel art tileset textures (24px grid — cave, water, shallow_water)
  for (const [terrain, [col, row]] of Object.entries(PIXEL_ART_COORDS)) {
    textures[terrain] = new Texture({
      source: pixelArtBase.source,
      frame: new Rectangle(
        col * PIXEL_ART_TILE_PX,
        row * PIXEL_ART_TILE_PX,
        PIXEL_ART_TILE_PX,
        PIXEL_ART_TILE_PX,
      ),
    });
  }

  return textures;
}
