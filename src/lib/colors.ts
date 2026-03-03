/** Tile type → color mapping for the map renderer */

export const TILE_COLORS: Record<string, number> = {
  grass: 0x8fbc8f,        // dark sea green
  plains: 0x8fbc8f,       // dark sea green
  forest: 0x228b22,       // forest green
  water: 0x4169e1,        // royal blue
  cave: 0x696969,         // dim gray
  mountain: 0xa0522d,     // sienna
  desert: 0xdeb887,       // burlywood
  shallow_water: 0x4682b4, // steel blue
};

export const FOOD_GLOW = 0x00ff88;
export const CARRION_COLOR = 0x8b0000;

/** Generate a deterministic color from an agent's generation + id */
export function agentColor(generation: number, id: bigint): number {
  const hue = (Number(id % 360n) + generation * 37) % 360;
  return hslToHex(hue, 70, 55);
}

function hslToHex(h: number, s: number, l: number): number {
  s /= 100;
  l /= 100;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const color = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * color);
  };
  return (f(0) << 16) | (f(8) << 8) | f(4);
}

/** NPC archetype colors */
export const NPC_COLORS: Record<string, number> = {
  grazer: 0x55aa55,
  predator: 0xcc3333,
  scavenger: 0x997744,
  hive: 0xddaa22,
};

/** Day/night overlay alpha */
export const NIGHT_ALPHA = 0.35;

/** Season tint colors */
export const SEASON_TINTS: Record<string, number> = {
  spring: 0x90ee90,   // light green
  summer: 0xffd700,   // gold
  autumn: 0xcd853f,   // peru
  winter: 0xadd8e6,   // light blue
};
