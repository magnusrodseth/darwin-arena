import { Assets, Texture, Rectangle } from 'pixi.js';
import tilesetUrl from '@/assets/punyworld-overworld-tileset.png';
import waterSheetUrl from '@/assets/Water+.png';

export { tilesetUrl };

const TILE_PX = 16;

/**
 * Tileset coordinates [col, row] for each terrain type.
 * null = no tileset match, fall back to colored rect.
 * 'water' prefix = sourced from Water+ sheet instead of overworld tileset.
 */
const TILE_COORDS: Record<string, [number, number] | null> = {
  grass: [0, 0],
  plains: [3, 0],
  forest: [0, 2],
  desert: [5, 0],
  mountain: null,
  cave: null,
};

/** Water+ sheet coordinates [col, row] for water terrain types. */
const WATER_COORDS: Record<string, [number, number]> = {
  water: [1, 2],
  shallow_water: [1, 0],
};

export type TileTextureMap = Record<string, Texture>;

export async function loadTileTextures(): Promise<TileTextureMap> {
  const [base, waterBase] = await Promise.all([
    Assets.load({ src: tilesetUrl, data: { scaleMode: 'nearest' } }),
    Assets.load({ src: waterSheetUrl, data: { scaleMode: 'nearest' } }),
  ]);

  const textures: TileTextureMap = {};

  for (const [terrain, coords] of Object.entries(TILE_COORDS)) {
    if (!coords) continue;
    const [col, row] = coords;
    textures[terrain] = new Texture({
      source: base.source,
      frame: new Rectangle(col * TILE_PX, row * TILE_PX, TILE_PX, TILE_PX),
    });
  }

  for (const [terrain, [col, row]] of Object.entries(WATER_COORDS)) {
    textures[terrain] = new Texture({
      source: waterBase.source,
      frame: new Rectangle(col * TILE_PX, row * TILE_PX, TILE_PX, TILE_PX),
    });
  }

  return textures;
}
