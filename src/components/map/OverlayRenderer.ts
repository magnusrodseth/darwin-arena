import { Graphics } from 'pixi.js';
import { NIGHT_ALPHA, SEASON_TINTS } from '@/lib/colors';

/** Full day/night fade takes this long (ms). */
const TRANSITION_MS = 2500;
const SEASON_ALPHA = 0.08;

/**
 * Renders fullscreen overlays for day/night cycle and season tinting.
 * Transitions fade smoothly instead of hard-toggling: setDayNight/setSeason
 * set a target and tick() lerps the current alpha toward it.
 */
export class OverlayRenderer {
  readonly nightOverlay: Graphics;
  readonly seasonOverlay: Graphics;

  private currentDayNight = 'day';
  private currentSeason = 'spring';
  private nightAlpha = 0;
  private targetNightAlpha = 0;

  constructor(private screenWidth: number, private screenHeight: number) {
    this.nightOverlay = new Graphics();
    this.drawNight();
    this.nightOverlay.alpha = 0;
    this.nightOverlay.visible = false;

    this.seasonOverlay = new Graphics();
    this.seasonOverlay.rect(0, 0, screenWidth, screenHeight);
    this.seasonOverlay.fill({ color: SEASON_TINTS.spring, alpha: SEASON_ALPHA });
    this.seasonOverlay.visible = false;
  }

  setDayNight(dayNight: string) {
    if (dayNight === this.currentDayNight) return;
    this.currentDayNight = dayNight;
    this.targetNightAlpha = dayNight === 'night' ? 1 : 0;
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
    this.seasonOverlay.fill({ color: tint, alpha: SEASON_ALPHA });
    this.seasonOverlay.visible = true;
  }

  /** Called from the app ticker: fades the night overlay toward its target. */
  tick(dtMs: number) {
    if (this.nightAlpha === this.targetNightAlpha) return;
    const step = dtMs / TRANSITION_MS;
    this.nightAlpha =
      this.nightAlpha < this.targetNightAlpha
        ? Math.min(this.targetNightAlpha, this.nightAlpha + step)
        : Math.max(this.targetNightAlpha, this.nightAlpha - step);
    this.nightOverlay.alpha = this.nightAlpha;
    this.nightOverlay.visible = this.nightAlpha > 0.001;
  }

  private drawNight() {
    this.nightOverlay.clear();
    this.nightOverlay.rect(0, 0, this.screenWidth, this.screenHeight);
    this.nightOverlay.fill({ color: 0x000033, alpha: NIGHT_ALPHA });
  }

  resize(width: number, height: number) {
    this.screenWidth = width;
    this.screenHeight = height;

    this.drawNight();

    if (this.currentSeason && SEASON_TINTS[this.currentSeason]) {
      this.seasonOverlay.clear();
      this.seasonOverlay.rect(0, 0, width, height);
      this.seasonOverlay.fill({
        color: SEASON_TINTS[this.currentSeason],
        alpha: SEASON_ALPHA,
      });
    }
  }

  destroy() {
    this.nightOverlay.destroy();
    this.seasonOverlay.destroy();
  }
}
