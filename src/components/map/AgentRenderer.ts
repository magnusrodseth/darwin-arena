import { AnimatedSprite, Container, Graphics, Text, TextStyle } from 'pixi.js';
import type { AnimalTextureMap, CharacterTextureList } from './AnimalTextures';

const TILE_SIZE = 16;
const HEALTH_BAR_WIDTH = 14;
const HEALTH_BAR_HEIGHT = 2;

export interface AgentData {
  id: bigint;
  name: string;
  x: number;
  y: number;
  energy: number;
  health: number;
  strength: number;
  speed: number;
  vision: number;
  charisma: number;
  generation: number;
  npcType?: string;
}

interface AgentSprite {
  container: Container;
  body: AnimatedSprite | Text;
  healthBar: Graphics;
  label: Text;
  baseScale: number;
  lastX: number;
  lastY: number;
  targetX: number;
  targetY: number;
  interpT: number;
}

const LABEL_STYLE = new TextStyle({
  fontSize: 6,
  fill: 0xffffff,
  fontFamily: 'monospace',
  align: 'center',
  stroke: { color: 0x000000, width: 2 },
});

const NPC_LABEL_STYLE = new TextStyle({
  fontSize: 5,
  fill: 0xcccccc,
  fontFamily: 'monospace',
  align: 'center',
  stroke: { color: 0x000000, width: 2 },
});

const EMOJI_STYLE = new TextStyle({
  fontSize: 14,
  align: 'center',
});

// Emoji mapping for agents
const AGENT_EMOJI: Record<string | 'player', string> = {
  player: '👤',
  predator: '🐺',
  scavenger: '🦅',
  hive: '🐝',
  grazer: '🐑',
};

/**
 * Manages rendering of agent sprites on the map.
 * Agents are colored circles with health bars and name labels.
 * Positions interpolate smoothly between ticks.
 */
/**
 * Scale for 100×100 RPG character sprites. At 1.0 the sprite fills exactly
 * one tile — the viewport zoom controls apparent screen size, not this value.
 * Animal sprites (16×16) use scale 1.0 for the same reason.
 */
const CHARACTER_SCALE = 1.0;

export class AgentRenderer {
  private sprites = new Map<string, AgentSprite>();
  private animalTextures: AnimalTextureMap;
  private characterTextures: CharacterTextureList;
  private onAgentClickCb: ((agentId: bigint) => void) | null = null;
  private selectedAgentId: bigint | null = null;
  private selectionRing: Graphics;
  private selectionPulse = 0;
  private agentLayer: Container;
  private ringLayer: Container;
  readonly container: Container;

  constructor(
    animalTextures: AnimalTextureMap,
    characterTextures: CharacterTextureList = [],
  ) {
    this.container = new Container();
    this.animalTextures = animalTextures;
    this.characterTextures = characterTextures;

    // Agent sprites go into agentLayer; ring sits on top in ringLayer
    this.agentLayer = new Container();
    this.ringLayer = new Container();
    this.container.addChild(this.agentLayer);
    this.container.addChild(this.ringLayer);

    // Selection ring — pulsing circle drawn around the selected agent
    this.selectionRing = new Graphics();
    this.selectionRing.visible = false;
    this.ringLayer.addChild(this.selectionRing);
  }

  setOnAgentClick(cb: ((agentId: bigint) => void) | null) {
    this.onAgentClickCb = cb;
  }

  setSelectedAgent(id: bigint | null) {
    this.selectedAgentId = id;
    if (!id) {
      this.selectionRing.visible = false;
      return;
    }
    // Position the ring immediately if sprite exists
    const sprite = this.sprites.get(id.toString());
    if (sprite) {
      this.selectionRing.visible = true;
      this.selectionRing.x = sprite.container.x;
      this.selectionRing.y = sprite.container.y;
    }
  }

  /** Get current world-pixel position of an agent */
  getAgentWorldPos(id: bigint): { x: number; y: number } | null {
    const sprite = this.sprites.get(id.toString());
    if (!sprite) return null;
    return { x: sprite.container.x, y: sprite.container.y };
  }

  /** Sync all agents — add new, update existing, remove dead */
  setAgents(agents: AgentData[]) {
    const activeIds = new Set<string>();

    for (const agent of agents) {
      const key = agent.id.toString();
      activeIds.add(key);

      const existing = this.sprites.get(key);
      if (existing) {
        // Update existing agent — set interpolation target
        if (existing.targetX !== agent.x || existing.targetY !== agent.y) {
          existing.lastX = existing.container.x / TILE_SIZE;
          existing.lastY = existing.container.y / TILE_SIZE;
          existing.targetX = agent.x;
          existing.targetY = agent.y;
          existing.interpT = 0;
        }
        this.updateHealthBar(existing, agent.health);
      } else {
        // Create new agent sprite
        const sprite = this.createAgentSprite(agent);
        this.sprites.set(key, sprite);
        this.agentLayer.addChild(sprite.container);
      }
    }

    // Remove dead agents
    for (const [key, sprite] of this.sprites) {
      if (!activeIds.has(key)) {
        this.agentLayer.removeChild(sprite.container);
        sprite.container.destroy({ children: true });
        this.sprites.delete(key);
      }
    }
  }

  /** Call each frame to interpolate agent positions */
  tick(dt: number) {
    for (const sprite of this.sprites.values()) {
      if (sprite.interpT < 1) {
        sprite.interpT = Math.min(1, sprite.interpT + dt / 400);
        const t = smoothstep(sprite.interpT);
        const x = lerp(sprite.lastX, sprite.targetX, t);
        const y = lerp(sprite.lastY, sprite.targetY, t);
        sprite.container.x = x * TILE_SIZE + TILE_SIZE / 2;
        sprite.container.y = y * TILE_SIZE + TILE_SIZE / 2;
      }
    }

    // Animate selection ring
    if (this.selectedAgentId && this.selectionRing.visible) {
      const sprite = this.sprites.get(this.selectedAgentId.toString());
      if (sprite) {
        this.selectionRing.x = sprite.container.x;
        this.selectionRing.y = sprite.container.y;
        this.selectionPulse += dt / 600;
        const pulse = 1 + 0.15 * Math.sin(this.selectionPulse * Math.PI * 2);
        this.selectionRing.clear();
        this.selectionRing.circle(0, 0, 12 * pulse);
        this.selectionRing.stroke({ color: 0x00ccff, width: 1.5, alpha: 0.8 });
      } else {
        this.selectionRing.visible = false;
      }
    }
  }

  /** Set visibility of name labels based on zoom level */
  setLabelVisibility(visible: boolean) {
    for (const sprite of this.sprites.values()) {
      sprite.label.visible = visible;
    }
  }

  /** Set whether to render as dots (far zoom) or full sprites (close zoom) */
  setDotMode(dotMode: boolean) {
    for (const sprite of this.sprites.values()) {
      const s = sprite.baseScale;
      sprite.body.scale.set(dotMode ? s * 0.6 : s);
      sprite.healthBar.visible = !dotMode;
    }
  }

  private createAgentSprite(agent: AgentData): AgentSprite {
    const cont = new Container();
    cont.eventMode = 'static';
    cont.cursor = 'pointer';
    cont.on('pointerdown', (e) => {
      e.stopPropagation();
      this.onAgentClickCb?.(agent.id);
    });
    const isNpc = !!agent.npcType;

    // Body — use animated sprite if textures exist for this animal,
    // else random RPG character, else emoji fallback
    const namePrefix = agent.name.split('-')[0];
    const animalFrames = this.animalTextures[namePrefix];

    let body: AnimatedSprite | Text;
    let baseScale = 1;
    if (animalFrames) {
      const sprite = new AnimatedSprite(animalFrames);
      sprite.animationSpeed = 0.05;
      sprite.anchor.set(0.5, 0.5);
      sprite.play();
      body = sprite;
    } else if (this.characterTextures.length > 0) {
      // Pick a deterministic character based on agent ID
      const idx = Number(agent.id % BigInt(this.characterTextures.length));
      const charFrames = this.characterTextures[idx].frames;
      const sprite = new AnimatedSprite(charFrames);
      sprite.animationSpeed = 0.08;
      sprite.anchor.set(0.5, 0.5);
      sprite.scale.set(CHARACTER_SCALE);
      sprite.play();
      body = sprite;
      baseScale = CHARACTER_SCALE;
    } else {
      const emoji = isNpc ? (AGENT_EMOJI[agent.npcType!] ?? '❓') : AGENT_EMOJI.player;
      body = new Text({ text: emoji, style: EMOJI_STYLE });
      body.anchor.set(0.5, 0.5);
    }
    cont.addChild(body);

    // Health bar
    const healthBar = new Graphics();
    this.drawHealthBar(healthBar, agent.health);
    healthBar.y = -9;
    cont.addChild(healthBar);

    // Name label — NPC uses smaller gray style
    const labelStyle = isNpc ? NPC_LABEL_STYLE : LABEL_STYLE;
    const label = new Text({ text: agent.name.substring(0, 10), style: labelStyle });
    label.anchor.set(0.5, 0);
    label.y = 8;
    label.visible = false; // only visible at close zoom
    cont.addChild(label);

    cont.x = agent.x * TILE_SIZE + TILE_SIZE / 2;
    cont.y = agent.y * TILE_SIZE + TILE_SIZE / 2;

    return {
      container: cont,
      body,
      healthBar,
      label,
      baseScale,
      lastX: agent.x,
      lastY: agent.y,
      targetX: agent.x,
      targetY: agent.y,
      interpT: 1,
    };
  }

  private updateHealthBar(sprite: AgentSprite, health: number) {
    sprite.healthBar.clear();
    this.drawHealthBar(sprite.healthBar, health);
  }

  private drawHealthBar(g: Graphics, health: number) {
    const pct = Math.max(0, Math.min(1, health / 50));
    const x = -HEALTH_BAR_WIDTH / 2;
    // Border
    g.rect(x - 1, -1, HEALTH_BAR_WIDTH + 2, HEALTH_BAR_HEIGHT + 2);
    g.fill({ color: 0x000000, alpha: 0.9 });
    // Background
    g.rect(x, 0, HEALTH_BAR_WIDTH, HEALTH_BAR_HEIGHT);
    g.fill({ color: 0x333333, alpha: 0.8 });
    // Fill
    const fillColor = pct > 0.5 ? 0x00cc00 : pct > 0.25 ? 0xcccc00 : 0xcc0000;
    g.rect(x, 0, HEALTH_BAR_WIDTH * pct, HEALTH_BAR_HEIGHT);
    g.fill(fillColor);
  }

  destroy() {
    for (const sprite of this.sprites.values()) {
      sprite.container.destroy({ children: true });
    }
    this.sprites.clear();
    this.container.destroy({ children: true });
  }
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}
