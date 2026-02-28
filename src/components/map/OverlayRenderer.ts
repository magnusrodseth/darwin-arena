import { Graphics } from 'pixi.js';
import { NIGHT_ALPHA, SEASON_TINTS } from '@/lib/colors';

/**
 * Renders fullscreen overlays for day/night cycle and season tinting.
 * These sit above the tile/agent layers but below the UI layer.
 */
export class OverlayRenderer {
  readonly nightOverlay: Graphics;
  readonly seasonOverlay: Graphics;

  private currentDayNight = 'day';
  private currentSeason = 'spring';

  constructor(private screenWidth: number, private screenHeight: number) {
    this.nightOverlay = new Graphics();
    this.nightOverlay.rect(0, 0, screenWidth, screenHeight);
    this.nightOverlay.fill({ color: 0x000033, alpha: NIGHT_ALPHA });
    this.nightOverlay.visible = false;

    this.seasonOverlay = new Graphics();
    this.seasonOverlay.rect(0, 0, screenWidth, screenHeight);
    this.seasonOverlay.fill({ color: SEASON_TINTS.spring, alpha: 0.05 });
    this.seasonOverlay.visible = false;
  }

  setDayNight(dayNight: string) {
    if (dayNight === this.currentDayNight) return;
    this.currentDayNight = dayNight;
    this.nightOverlay.visible = dayNight === 'night';
  }

  setSeason(season: string) {
    if (season === this.currentSeason) return;
    this.currentSeason = season;

    const tint = SEASON_TINTS[season];
    if (!tint) {
      this.seasonOverlay.visible = false;
      return;
    }

    this.seasonOverlay.clear();
    this.seasonOverlay.rect(0, 0, this.screenWidth, this.screenHeight);
    this.seasonOverlay.fill({ color: tint, alpha: 0.08 });
    this.seasonOverlay.visible = true;
  }

  resize(width: number, height: number) {
    this.screenWidth = width;
    this.screenHeight = height;

    this.nightOverlay.clear();
    this.nightOverlay.rect(0, 0, width, height);
    this.nightOverlay.fill({ color: 0x000033, alpha: NIGHT_ALPHA });

    if (this.currentSeason && SEASON_TINTS[this.currentSeason]) {
      this.seasonOverlay.clear();
      this.seasonOverlay.rect(0, 0, width, height);
      this.seasonOverlay.fill({ color: SEASON_TINTS[this.currentSeason], alpha: 0.08 });
    }
  }

  destroy() {
    this.nightOverlay.destroy();
    this.seasonOverlay.destroy();
  }
}
