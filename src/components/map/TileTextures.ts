import { Assets, Texture, Rectangle } from 'pixi.js';
import tilesetUrl from '@/assets/punyworld-overworld-tileset.png';
import waterSheetUrl from '@/assets/Water+.png';
import rockTilesetUrl from '@/assets/pixel_art_top_down_tileset/tileset/tileset.png';

export { tilesetUrl };

/** All sheet URLs this module loads — used for cleanup on unmount. */
export const tileTextureUrls = [tilesetUrl, waterSheetUrl, rockTilesetUrl];

/** Tile size in the main punyworld tileset and the Water+ sheet. */
const TILE_PX = 16;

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
  mountain: null, // from the rock tileset below
};

/**
 * Water+ sheet coordinates [col, row] (16px tiles, 12 cols × 14 rows).
 *
 * Notable tiles (verified by pixel extraction):
 *   [0,2]: Very dark navy — TilingSprite background (deep_water)
 *   [9,1]: Dark navy with circular current rings — impassable ocean (water)
 *   [0,1]: Light cyan/mint — shallow passable water
 */
const WATER_COORDS: Record<string, [number, number]> = {
  deep_water:    [4, 1], // Dark navy with scale/bubble pattern — scrolling ocean background
  water:         [9, 1], // Dark navy with circular currents — impassable ocean border
  shallow_water: [0, 1], // Light cyan/mint — passable shallows
};

/** Interior cobblestone tile from the top-down rock tileset (16px grid). */
const MOUNTAIN_COORD: [number, number] = [2, 5];

export type TileTextureMap = Record<string, Texture>;

export async function loadTileTextures(): Promise<TileTextureMap> {
  const [base, waterBase, rockBase] = await Promise.all([
    Assets.load({ src: tilesetUrl, data: { scaleMode: 'nearest' } }),
    Assets.load({ src: waterSheetUrl, data: { scaleMode: 'nearest' } }),
    Assets.load({ src: rockTilesetUrl, data: { scaleMode: 'nearest' } }),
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

  // Mountain: real 16px cobblestone tile (replaces the old 905KB AI image
  // that was squashed onto every mountain tile)
  const [mcol, mrow] = MOUNTAIN_COORD;
  textures['mountain'] = new Texture({
    source: rockBase.source,
    frame: new Rectangle(mcol * TILE_PX, mrow * TILE_PX, TILE_PX, TILE_PX),
  });

  return textures;
}
