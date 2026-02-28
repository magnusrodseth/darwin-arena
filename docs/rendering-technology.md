# Rendering Technology

## Decision: PixiJS + React

The spectator client uses **PixiJS** for world rendering and **React** for UI chrome. This separation lets each library do what it's best at.

## Architecture

| Layer | Technology | Responsibility |
|-------|-----------|----------------|
| World rendering | PixiJS | Tiles, agents, effects, animations |
| Pan/zoom/camera | pixi-viewport | Google Maps-style navigation |
| UI (panels, leaderboards, chat) | React | Sidebar feeds, agent inspector, settings |
| State management | SpacetimeDB client SDK subscriptions | Real-time state from server |
| Art style | 16x16 or 32x32 pixel art spritesheet | Tile types + agent sprites |

## Why PixiJS

PixiJS is a 2D WebGL renderer — extremely fast, handles thousands of sprites without performance issues. The game dev community uses it heavily for tile-based maps, sprite rendering, camera panning and zooming.

Key advantages for Darwin Arena:

- **Spritesheet / texture atlas support** — exactly what's needed for grid world tiles and agent sprites.
- **Viewport rendering** — at 2048x2048 tiles we never render the full map. We render a viewport and load/unload tiles as the camera moves. PixiJS handles this with its culling and container system.
- **pixi-viewport plugin** — provides pan/zoom/drag out of the box, critical for the spectator experience.
- **Performance** — WebGL-accelerated rendering handles thousands of visible entities at 60fps.

## Alternatives Considered

### Phaser

Built on top of PixiJS. Adds a full game framework with tilemaps, cameras, input handling, and scene management. The tilemap system is purpose-built for grid worlds.

**Rejected because:** Phaser is opinionated — it wants to own the game loop, scene management, and input. Since actual game logic lives in SpacetimeDB (not client-side), we'd fight Phaser's architecture. We'd use maybe 30% of what Phaser offers and ignore the rest.

### Raw HTML Canvas

Simple, no dependencies. But once you're rendering hundreds of visible tiles plus agents plus effects, raw canvas gets slow and you end up rebuilding what PixiJS already provides.

### Three.js (2D mode)

A 3D engine used with an orthographic camera. Massive complexity for no benefit in a 2D pixel art game.

## How the Pieces Connect

```
SpacetimeDB subscription fires
    → Shared state store updates (agent positions, tile states)
        → PixiJS reads store, redraws sprites at new positions
        → React reads store, updates sidebar UI
```

The React app mounts a PixiJS canvas in a component. SpacetimeDB client SDK pushes state updates into a shared store. Both React (for UI) and PixiJS (for the world) read from that store.

When an agent moves, the SpacetimeDB subscription fires, updates the store, and PixiJS redraws the sprite at the new position. React updates the sidebar if you're following that agent.

## Zoom Level Rendering Strategy

| Zoom Level | Rendering Approach |
|-----------|-------------------|
| **World View** (fully zoomed out) | Heatmap overlays — no individual sprites, just colored regions for density/territory/resources |
| **Continent View** (medium zoom) | Agents as colored dots, terrain features visible, migration trails |
| **Local View** (close zoom) | Individual agent sprites, tile-level detail, speech bubbles, animations |
| **Agent View** (deepest zoom) | Picture-in-picture of single agent's perspective, fog of war |

pixi-viewport handles the zoom transitions. At each zoom level, different sprite containers are shown/hidden to maintain performance.

## Asset Requirements

For the pixel art aesthetic:

- **Tile spritesheet:** Grass, forest, water, cave, mountain, desert, shallow water — at 16x16 or 32x32 pixels per tile.
- **Agent spritesheet:** Base agent sprite with color variations for lineage/dynasty identification. A few animation frames for idle, moving, attacking, foraging.
- **Effect sprites:** Signal bubble, energy particles, death effect, breeding sparkle.
- **UI icons:** Action icons, stat icons, leaderboard badges.

The pixel art aesthetic is forgiving — few assets needed to look charming, and tiny textures perform brilliantly.
