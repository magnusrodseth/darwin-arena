import { Container, Graphics, Text, TextStyle } from 'pixi.js';

const TILE_SIZE = 16;

interface FloatingText {
  text: Text;
  startY: number;
  elapsed: number;
  duration: number;
}

interface FlashEffect {
  graphics: Graphics;
  elapsed: number;
  duration: number;
}

const DAMAGE_STYLE = new TextStyle({
  fontSize: 10,
  fontFamily: 'monospace',
  fontWeight: 'bold',
  fill: 0xff4444,
  stroke: { color: 0x000000, width: 2 },
});

const SIGNAL_STYLE = new TextStyle({
  fontSize: 8,
  fontFamily: 'monospace',
  fill: 0xffffff,
  wordWrap: true,
  wordWrapWidth: 120,
});

const BIRTH_STYLE = new TextStyle({
  fontSize: 8,
  fontFamily: 'monospace',
  fontWeight: 'bold',
  fill: 0x00ffaa,
});

/**
 * Renders transient visual effects triggered by event table onInsert callbacks.
 * Effects auto-remove after their duration.
 */
export class EffectRenderer {
  private floatingTexts: FloatingText[] = [];
  private flashEffects: FlashEffect[] = [];
  readonly container: Container;

  constructor() {
    this.container = new Container();
  }

  /** Floating damage number at a world position */
  addDamageNumber(x: number, y: number, damage: number) {
    const text = new Text({
      text: `-${damage}`,
      style: DAMAGE_STYLE,
    });
    text.anchor.set(0.5);
    text.x = x * TILE_SIZE + TILE_SIZE / 2;
    text.y = y * TILE_SIZE;

    this.container.addChild(text);
    this.floatingTexts.push({
      text,
      startY: text.y,
      elapsed: 0,
      duration: 1500,
    });
  }

  /** Speech bubble for signal messages */
  addSignalBubble(x: number, y: number, message: string) {
    const bubble = new Container();

    // Background
    const bg = new Graphics();
    const padding = 4;
    const maxWidth = 128;
    const textObj = new Text({
      text: message.substring(0, 64),
      style: SIGNAL_STYLE,
    });
    textObj.x = padding;
    textObj.y = padding;

    const w = Math.min(maxWidth, textObj.width + padding * 2);
    const h = textObj.height + padding * 2;

    bg.roundRect(0, 0, w, h, 4);
    bg.fill({ color: 0x222244, alpha: 0.85 });
    bg.stroke({ color: 0x6666aa, width: 1 });

    bubble.addChild(bg);
    bubble.addChild(textObj);
    bubble.x = x * TILE_SIZE + TILE_SIZE / 2 - w / 2;
    bubble.y = y * TILE_SIZE - h - 12;

    this.container.addChild(bubble);
    // Wrap in a FloatingText for lifecycle management
    // Use a dummy Text — the whole bubble fades via container alpha
    this.floatingTexts.push({
      text: bubble as unknown as Text,
      startY: bubble.y,
      elapsed: 0,
      duration: 3000,
    });
  }

  /** Brief flash at death location */
  addDeathFlash(x: number, y: number) {
    const g = new Graphics();
    g.circle(
      x * TILE_SIZE + TILE_SIZE / 2,
      y * TILE_SIZE + TILE_SIZE / 2,
      TILE_SIZE,
    );
    g.fill({ color: 0xff0000, alpha: 0.6 });

    this.container.addChild(g);
    this.flashEffects.push({ graphics: g, elapsed: 0, duration: 600 });
  }

  /** Birth sparkle at spawn location */
  addBirthSparkle(x: number, y: number, name: string) {
    const sparkle = new Container();

    const g = new Graphics();
    g.star(
      x * TILE_SIZE + TILE_SIZE / 2,
      y * TILE_SIZE + TILE_SIZE / 2,
      5,
      TILE_SIZE * 0.8,
      TILE_SIZE * 0.3,
    );
    g.fill({ color: 0x00ffaa, alpha: 0.7 });
    sparkle.addChild(g);

    const label = new Text({
      text: name.substring(0, 12),
      style: BIRTH_STYLE,
    });
    label.anchor.set(0.5);
    label.x = x * TILE_SIZE + TILE_SIZE / 2;
    label.y = y * TILE_SIZE - 8;
    sparkle.addChild(label);

    this.container.addChild(sparkle);
    this.flashEffects.push({
      graphics: sparkle as unknown as Graphics,
      elapsed: 0,
      duration: 1200,
    });
  }

  /** Call each frame to animate effects */
  tick(dtMs: number) {
    // Animate floating texts (drift up + fade out)
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.elapsed += dtMs;
      const t = ft.elapsed / ft.duration;

      if (t >= 1) {
        this.container.removeChild(ft.text);
        ft.text.destroy();
        this.floatingTexts.splice(i, 1);
      } else {
        ft.text.y = ft.startY - 20 * t;
        ft.text.alpha = 1 - t * t;
      }
    }

    // Animate flash effects (fade out)
    for (let i = this.flashEffects.length - 1; i >= 0; i--) {
      const fe = this.flashEffects[i];
      fe.elapsed += dtMs;
      const t = fe.elapsed / fe.duration;

      if (t >= 1) {
        this.container.removeChild(fe.graphics);
        fe.graphics.destroy();
        this.flashEffects.splice(i, 1);
      } else {
        fe.graphics.alpha = 1 - t;
        fe.graphics.scale.set(1 + t * 0.5);
      }
    }
  }

  destroy() {
    for (const ft of this.floatingTexts) {
      ft.text.destroy();
    }
    for (const fe of this.flashEffects) {
      fe.graphics.destroy();
    }
    this.floatingTexts = [];
    this.flashEffects = [];
    this.container.destroy({ children: true });
  }
}
