import { Assets, Texture, Rectangle } from 'pixi.js';
import fruitSheetUrl from '@/assets/Fruit+.png';

export { fruitSheetUrl };

/** All sheet URLs this module loads — used for cleanup on unmount. */
export const foodTextureUrls = [fruitSheetUrl];

const FRAME = 16;
const COLS = 38;
const ROWS = 6;

/** Load the Fruit+ spritesheet and slice into individual 16x16 textures. */
export async function loadFoodTextures(): Promise<Texture[]> {
  const base = await Assets.load({
    src: fruitSheetUrl,
    data: { scaleMode: 'nearest' },
  });

  const textures: Texture[] = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      textures.push(
        new Texture({
          source: base.source,
          frame: new Rectangle(c * FRAME, r * FRAME, FRAME, FRAME),
        }),
      );
    }
  }

  return textures;
}
