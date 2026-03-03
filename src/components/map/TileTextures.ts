import { Assets, Texture, Rectangle } from 'pixi.js';
import tilesetUrl from '@/assets/punyworld-overworld-tileset.png';
import waterSheetUrl from '@/assets/Water+.png';
import pixelArtTilesetUrl from '@/assets/pixel_art_top_down_tileset/tileset/tileset.png';

export { tilesetUrl, pixelArtTilesetUrl };

const TILE_PX = 16;

/**
 * Tileset coordinates [col, row] for each terrain type.
 * null = no tileset match, fall back to colored rect.
 * 'water' prefix = sourced from Water+ sheet instead of overworld tileset.
 * 'pixel' prefix = sourced from pixel art tileset.
 */
const TILE_COORDS: Record<string, [number, number] | null> = {
  grass: [0, 0],
  plains: [3, 0],
  forest: [0, 2],
  desert: [5, 0],
  mountain: null,
  cave: null, // Will be sourced from pixel art tileset
};

/** Water+ sheet coordinates [col, row] for water terrain types. */
const WATER_COORDS: Record<string, [number, number]> = {
  water: [1, 2],
  shallow_water: [1, 0],
  deep_water: [0, 2], // Dark water for background
};

/** Pixel art tileset coordinates [col, row] for cave and other tiles. */
const PIXEL_ART_COORDS: Record<string, [number, number]> = {
  cave: [0, 5], // Cave tile from pixel art tileset
};

export type TileTextureMap = Record<string, Texture>;

export async function loadTileTextures(): Promise<TileTextureMap> {
  const [base, waterBase, pixelArtBase] = await Promise.all([
    Assets.load({ src: tilesetUrl, data: { scaleMode: 'nearest' } }),
    Assets.load({ src: waterSheetUrl, data: { scaleMode: 'nearest' } }),
    Assets.load({ src: pixelArtTilesetUrl, data: { scaleMode: 'nearest' } }),
  ]);

  const textures: TileTextureMap = {};

  // Load main tileset textures
  for (const [terrain, coords] of Object.entries(TILE_COORDS)) {
    if (!coords) continue;
    const [col, row] = coords;
    textures[terrain] = new Texture({
      source: base.source,
      frame: new Rectangle(col * TILE_PX, row * TILE_PX, TILE_PX, TILE_PX),
    });
  }

  // Load water textures
  for (const [terrain, [col, row]] of Object.entries(WATER_COORDS)) {
    textures[terrain] = new Texture({
      source: waterBase.source,
      frame: new Rectangle(col * TILE_PX, row * TILE_PX, TILE_PX, TILE_PX),
    });
  }

  // Load pixel art tileset textures (cave, etc.)
  for (const [terrain, [col, row]] of Object.entries(PIXEL_ART_COORDS)) {
    textures[terrain] = new Texture({
      source: pixelArtBase.source,
      frame: new Rectangle(col * TILE_PX, row * TILE_PX, TILE_PX, TILE_PX),
    });
  }

  return textures;
}
