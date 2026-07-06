/** Tile type → color mapping for the map renderer */

export const TILE_COLORS: Record<string, number> = {
  grass: 0x8fbc8f,        // dark sea green
  plains: 0x8fbc8f,       // dark sea green
  forest: 0x228b22,       // forest green
  water: 0x4169e1,        // royal blue
  mountain: 0xa0522d,     // sienna
  desert: 0xdeb887,       // burlywood
  shallow_water: 0x4682b4, // steel blue
};

export const CARRION_COLOR = 0x8b0000;

/** Day/night overlay alpha */
export const NIGHT_ALPHA = 0.35;

/** Season tint colors */
export const SEASON_TINTS: Record<string, number> = {
  spring: 0x90ee90,   // light green
  summer: 0xffd700,   // gold
  autumn: 0xcd853f,   // peru
  winter: 0xadd8e6,   // light blue
};
