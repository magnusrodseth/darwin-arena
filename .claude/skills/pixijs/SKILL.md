---
name: pixijs
description: >
  PixiJS v8 rendering patterns for the Darwin Arena spectator client.
  Covers Application setup, sprites, spritesheets, containers, TilingSprite,
  AnimatedSprite, ParticleContainer, texture loading, and React integration.
  Includes pixi-viewport for pan/zoom/drag camera control over the tile map.
  Use when: (1) building or modifying the spectator map renderer,
  (2) creating or updating PixiJS components, sprites, or containers,
  (3) implementing tile rendering, agent sprites, or visual effects,
  (4) setting up pixi-viewport for camera/zoom control,
  (5) integrating PixiJS canvas with React components,
  (6) user mentions "pixi", "pixijs", "viewport", "sprites", "tilemap",
  "renderer", "canvas", "map rendering", or "spectator view".
---

# PixiJS Rendering Skill

## Packages

```
pixi.js         — 2D WebGL/WebGPU renderer (v8)
pixi-viewport   — Pan/zoom/drag camera plugin
```

All imports from `pixi.js`. Never import from `@pixi/core` or subpackages.

## Application Setup (v8)

v8 requires async init. Constructor takes no options — pass them to `init()`.

```typescript
import { Application, Assets, Sprite } from 'pixi.js';

const app = new Application();

await app.init({
  width: 800,
  height: 600,
  backgroundColor: 0x1099bb,
  antialias: true,
  resolution: window.devicePixelRatio,
  preference: 'webgl',
  resizeTo: window,
});

document.body.appendChild(app.canvas);
```

Cleanup: `app.destroy(true, { children: true, texture: true })`.

## React Integration

Mount PixiJS inside a React component via `useEffect` + `useRef`:

```tsx
import { useEffect, useRef } from 'react';
import { Application } from 'pixi.js';

export function PixiCanvas() {
  const containerRef = useRef<HTMLDivElement>(null);
  const appRef = useRef<Application | null>(null);

  useEffect(() => {
    let mounted = true;
    const app = new Application();

    app.init({
      resizeTo: containerRef.current!,
      backgroundColor: 0x111111,
      antialias: true,
      resolution: window.devicePixelRatio || 1,
      autoDensity: true,
    }).then(() => {
      if (!mounted || !containerRef.current) {
        app.destroy(true, { children: true, texture: true });
        return;
      }
      appRef.current = app;
      containerRef.current.appendChild(app.canvas);
      // Set up scene here
    });

    return () => {
      mounted = false;
      appRef.current?.destroy(true, { children: true, texture: true });
      appRef.current = null;
    };
  }, []);

  return <div ref={containerRef} style={{ width: '100%', height: '100%' }} />;
}
```

Key rules:
- Check `mounted` flag after async `init()` to prevent stale mounts
- `destroy(true, { children: true, texture: true })` in cleanup
- `autoDensity: true` for HiDPI displays
- Empty deps `[]` — create the app once

## Textures & Assets

```typescript
// Single texture
const texture = await Assets.load('tile.png');
const sprite = new Sprite(texture);

// Multiple textures
const textures = await Assets.load(['grass.png', 'water.png', 'forest.png']);

// From spritesheet JSON (TexturePacker format)
await Assets.load('tileset.json');
const grassSprite = Sprite.from('grass_tile.png'); // frame name from JSON
```

## Sprites

```typescript
const sprite = new Sprite(texture);
sprite.anchor.set(0.5);       // center anchor
sprite.position.set(100, 200);
sprite.scale.set(2);
sprite.tint = 0xff0000;       // color tint
sprite.rotation = Math.PI / 4;
app.stage.addChild(sprite);
```

## TilingSprite (Repeating Tiles)

For backgrounds or large repeating tile patterns:

```typescript
import { TilingSprite, Texture } from 'pixi.js';

const tiling = new TilingSprite({
  texture: Texture.from('grass.png'),
  width: 800,
  height: 600,
});

tiling.tilePosition.x = -cameraX; // scroll the pattern
tiling.tilePosition.y = -cameraY;
tiling.tileScale.set(zoomLevel);   // zoom the pattern
```

## AnimatedSprite (Frame Animations)

```typescript
import { AnimatedSprite, Texture } from 'pixi.js';

const frames = [];
for (let i = 0; i < 8; i++) {
  frames.push(Texture.from(`agent_walk_${i}.png`));
}

const anim = new AnimatedSprite(frames);
anim.animationSpeed = 0.15;
anim.loop = true;
anim.play();
anim.anchor.set(0.5);
```

Controls: `.play()`, `.stop()`, `.gotoAndPlay(n)`, `.gotoAndStop(n)`.
Events: `.onComplete`, `.onFrameChange`, `.onLoop`.

## Containers (Scene Graph)

Group display objects for collective transforms:

```typescript
import { Container } from 'pixi.js';

const tileLayer = new Container();
const agentLayer = new Container();
const uiLayer = new Container();

app.stage.addChild(tileLayer);
app.stage.addChild(agentLayer);
app.stage.addChild(uiLayer);
```

Methods: `addChild`, `removeChild`, `removeChildren`, `getChildByLabel`.

### cacheAsTexture (Performance)

Cache a static container as a single GPU texture:

```typescript
container.cacheAsTexture();
container.updateCacheTexture(); // if contents changed
```

## ParticleContainer (Mass Sprites)

For thousands of identical sprites (background tiles, particles):

```typescript
import { ParticleContainer, Particle, Texture } from 'pixi.js';

const particles = new ParticleContainer({
  dynamicProperties: {
    position: true,  // update each frame
    rotation: false,
    color: false,
    vertex: false,
  },
});

const texture = Texture.from('tile.png');
for (let i = 0; i < 10000; i++) {
  particles.addParticle(new Particle({
    texture,
    x: (i % 100) * 32,
    y: Math.floor(i / 100) * 32,
  }));
}
```

## Ticker (Game Loop)

```typescript
app.ticker.add((ticker) => {
  sprite.x += speed * ticker.deltaTime; // frame-independent
});
app.ticker.maxFPS = 60;
```

## pixi-viewport (Camera)

For full API and patterns, see [references/pixi-viewport.md](references/pixi-viewport.md).

```typescript
import { Viewport } from 'pixi-viewport';

const viewport = new Viewport({
  screenWidth: window.innerWidth,
  screenHeight: window.innerHeight,
  worldWidth: 2048 * 32,
  worldHeight: 2048 * 32,
  events: app.renderer.events,
});

app.stage.addChild(viewport);
viewport.drag().pinch().wheel().decelerate();
viewport.clampZoom({ minScale: 0.1, maxScale: 4 });

// Add game content to viewport, not stage
viewport.addChild(tileLayer);
viewport.addChild(agentLayer);
```

## Darwin Arena Scene Architecture

```
app.stage
  └── viewport (pixi-viewport — pan/zoom)
       ├── tileLayer (Container — terrain tiles)
       ├── agentLayer (Container — agent sprites)
       └── effectLayer (Container — signals, particles)
  └── uiLayer (Container — HUD, unaffected by zoom)
```

### Zoom Level Rendering

| viewport.scale.x | Render Strategy |
|-------------------|----------------|
| < 0.2 | Heatmap overlay (colored rects, no sprites) |
| 0.2–0.5 | Terrain tiles + agents as colored dots |
| 0.5–1.5 | Full tile sprites + agent sprites + labels |
| > 1.5 | Full detail + speech bubbles + stat bars |

Switch container visibility based on `viewport.scale.x`.

### Tile Culling

Only render tiles visible in the viewport:

1. Calculate visible tile bounds from viewport position + screen size
2. Add/remove tile sprites as bounds change
3. Pool sprite objects — reuse instead of create/destroy
