# pixi-viewport Reference

## Table of Contents

- [Installation & Setup](#installation--setup)
- [Plugin Chain](#plugin-chain)
- [Clamping](#clamping)
- [Viewport Events](#viewport-events)
- [Programmatic Camera Control](#programmatic-camera-control)
- [React Integration](#react-integration)
- [Resize Handling](#resize-handling)

## Installation & Setup

```bash
pnpm add pixi-viewport
```

```typescript
import { Viewport } from 'pixi-viewport';

const viewport = new Viewport({
  screenWidth: window.innerWidth,
  screenHeight: window.innerHeight,
  worldWidth: 2048 * 32,   // total world pixel width
  worldHeight: 2048 * 32,  // total world pixel height
  events: app.renderer.events, // REQUIRED for wheel/touch
});

app.stage.addChild(viewport);
```

`events: app.renderer.events` is required for wheel zoom and touch to work when the canvas is positioned or scaled.

## Plugin Chain

Plugins are chainable. Each returns the viewport instance.

```typescript
viewport
  .drag()           // click-drag to pan
  .pinch()          // pinch-to-zoom (touch)
  .wheel()          // scroll wheel zoom
  .decelerate();    // momentum after drag release
```

### drag(options?)

Enable click-drag panning.

```typescript
viewport.drag({
  direction: 'all',     // 'all' | 'x' | 'y'
  pressDrag: true,      // drag requires mouse button down
  wheel: true,          // allow wheel to scroll
  wheelScroll: 1,       // scroll speed
  underflow: 'center',  // what to show when world < screen
});
```

### pinch(options?)

Enable pinch-to-zoom on touch devices.

### wheel(options?)

Enable scroll wheel zoom.

```typescript
viewport.wheel({
  percent: 0.1,         // zoom percent per scroll
  smooth: false,        // smooth zoom animation
  interrupt: true,      // stop momentum on scroll
  reverse: false,       // reverse scroll direction
});
```

### decelerate(options?)

Add momentum/friction after drag release.

```typescript
viewport.decelerate({
  friction: 0.95,       // 0 = stop immediately, 1 = never stop
  bounce: 0.8,          // bounce elasticity
  minSpeed: 0.01,       // minimum speed before stop
});
```

## Clamping

### clampZoom(options)

Restrict zoom scale range.

```typescript
viewport.clampZoom({
  minScale: 0.1,   // minimum zoom out
  maxScale: 4,     // maximum zoom in
});

// Alternative: clamp by world dimensions visible on screen
viewport.clampZoom({
  minWidth: 200,    // min world pixels visible horizontally
  maxWidth: 5000,   // max world pixels visible horizontally
});
```

### clamp(options?)

Restrict viewport panning to world boundaries.

```typescript
viewport.clamp({
  left: true,       // clamp to left edge
  right: true,      // clamp to right edge
  top: true,        // clamp to top edge
  bottom: true,     // clamp to bottom edge
  direction: 'all', // 'all' | 'x' | 'y'
  underflow: 'center', // when world < screen: 'center' | 'top-left' | etc.
});
```

### bounce(options?)

Bounce back when panning past world boundaries.

```typescript
viewport.bounce({
  sides: 'all',     // 'all' | 'horizontal' | 'vertical'
  friction: 0.5,
  time: 150,        // bounce animation ms
  ease: 'easeInOutSine',
  underflow: 'center',
});
```

## Viewport Events

```typescript
viewport.on('moved', (e) => {
  // Fired on any viewport movement (drag, wheel, snap, etc.)
  // e.viewport = the viewport
  // e.type = 'drag' | 'pinch' | 'wheel' | 'animate' | etc.
});

viewport.on('zoomed', (e) => {
  // Fired on zoom change
  // e.viewport, e.type
});

viewport.on('clicked', (e) => {
  // Fired on click (not drag)
  // e.event = original event
  // e.screen = screen coordinates
  // e.world = world coordinates
});

viewport.on('drag-start', (e) => { /* drag began */ });
viewport.on('drag-end', (e) => { /* drag ended */ });
viewport.on('moved-end', () => { /* viewport stopped moving */ });
```

## Programmatic Camera Control

### snap(x, y, options?)

Animate camera to a world position.

```typescript
viewport.snap(worldX, worldY, {
  time: 1000,           // animation duration ms
  ease: 'easeInOutSine',
  removeOnComplete: true,
  removeOnInterrupt: true,
  forceStart: false,
});
```

### follow(target, options?)

Follow a display object.

```typescript
viewport.follow(agentSprite, {
  speed: 0,          // 0 = immediate, >0 = follow speed
  acceleration: null,
  radius: null,      // only follow when target outside radius
});

// Stop following
viewport.plugins.remove('follow');
```

### snapZoom(options)

Animate zoom to a specific scale.

```typescript
viewport.snapZoom({
  width: 1000,   // zoom to show this many world pixels
  time: 1000,
  ease: 'easeInOutSine',
  removeOnComplete: true,
});
```

### Direct position/scale

```typescript
// Move viewport to world position
viewport.moveCenter(worldX, worldY);

// Set zoom directly
viewport.setZoom(2.0); // 2x zoom

// Read current state
const center = viewport.center;     // { x, y } world coords
const scale = viewport.scale.x;     // current zoom level
const corner = viewport.corner;     // top-left world coords
```

## React Integration

Pattern for mounting pixi-viewport inside a React PixiJS component:

```tsx
import { useEffect, useRef } from 'react';
import { Application, Container } from 'pixi.js';
import { Viewport } from 'pixi-viewport';

export function GameCanvas() {
  const containerRef = useRef<HTMLDivElement>(null);
  const appRef = useRef<Application | null>(null);
  const viewportRef = useRef<Viewport | null>(null);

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

      const viewport = new Viewport({
        screenWidth: containerRef.current.clientWidth,
        screenHeight: containerRef.current.clientHeight,
        worldWidth: 2048 * 32,
        worldHeight: 2048 * 32,
        events: app.renderer.events,
      });

      viewport.drag().pinch().wheel().decelerate();
      viewport.clampZoom({ minScale: 0.05, maxScale: 4 });

      app.stage.addChild(viewport);
      viewportRef.current = viewport;

      // Add game layers to viewport
      const tileLayer = new Container();
      const agentLayer = new Container();
      viewport.addChild(tileLayer);
      viewport.addChild(agentLayer);
    });

    return () => {
      mounted = false;
      viewportRef.current = null;
      appRef.current?.destroy(true, { children: true, texture: true });
      appRef.current = null;
    };
  }, []);

  return <div ref={containerRef} style={{ width: '100%', height: '100%' }} />;
}
```

## Resize Handling

Update viewport on window resize:

```typescript
window.addEventListener('resize', () => {
  viewport.resize(
    window.innerWidth,
    window.innerHeight,
    viewport.worldWidth,
    viewport.worldHeight
  );
});
```

If using `resizeTo` on the app, the renderer resizes automatically but the viewport still needs its `screenWidth`/`screenHeight` updated.
