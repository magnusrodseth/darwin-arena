import { Container, Graphics, Text, TextStyle } from 'pixi.js';
import { agentColor, NPC_COLORS } from '@/lib/colors';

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
  body: Graphics;
  healthBar: Graphics;
  label: Text;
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
});

const NPC_LABEL_STYLE = new TextStyle({
  fontSize: 5,
  fill: 0x999999,
  fontFamily: 'monospace',
  align: 'center',
});

/**
 * Manages rendering of agent sprites on the map.
 * Agents are colored circles with health bars and name labels.
 * Positions interpolate smoothly between ticks.
 */
export class AgentRenderer {
  private sprites = new Map<string, AgentSprite>();
  readonly container: Container;

  constructor() {
    this.container = new Container();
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
        this.container.addChild(sprite.container);
      }
    }

    // Remove dead agents
    for (const [key, sprite] of this.sprites) {
      if (!activeIds.has(key)) {
        this.container.removeChild(sprite.container);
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
      sprite.body.scale.set(dotMode ? 0.5 : 1);
      sprite.healthBar.visible = !dotMode;
    }
  }

  private createAgentSprite(agent: AgentData): AgentSprite {
    const cont = new Container();
    const isNpc = !!agent.npcType;
    const color = isNpc
      ? (NPC_COLORS[agent.npcType!] ?? 0x888888)
      : agentColor(agent.generation, agent.id);
    const alpha = isNpc ? 0.85 : 1.0;

    // Body — shape depends on NPC type
    const body = new Graphics();
    switch (agent.npcType) {
      case 'predator': {
        // Diamond (45-degree rotated square)
        const r = 5;
        body.moveTo(0, -r);
        body.lineTo(r, 0);
        body.lineTo(0, r);
        body.lineTo(-r, 0);
        body.closePath();
        body.fill({ color, alpha });
        body.stroke({ color: 0x000000, width: 1 });
        break;
      }
      case 'scavenger': {
        // Triangle
        const r = 4;
        body.moveTo(0, -r);
        body.lineTo(r, r);
        body.lineTo(-r, r);
        body.closePath();
        body.fill({ color, alpha });
        body.stroke({ color: 0x000000, width: 1 });
        break;
      }
      case 'hive': {
        // Hexagon
        const r = 4;
        for (let i = 0; i < 6; i++) {
          const angle = (Math.PI / 3) * i - Math.PI / 6;
          const px = r * Math.cos(angle);
          const py = r * Math.sin(angle);
          if (i === 0) body.moveTo(px, py);
          else body.lineTo(px, py);
        }
        body.closePath();
        body.fill({ color, alpha });
        body.stroke({ color: 0x000000, width: 1 });
        break;
      }
      case 'grazer': {
        // Smaller circle
        body.circle(0, 0, 4);
        body.fill({ color, alpha });
        body.stroke({ color: 0x000000, width: 1 });
        break;
      }
      default: {
        // Player — standard circle
        body.circle(0, 0, 6);
        body.fill(color);
        body.stroke({ color: 0x000000, width: 1 });
        break;
      }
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
    // Background
    g.rect(-HEALTH_BAR_WIDTH / 2, 0, HEALTH_BAR_WIDTH, HEALTH_BAR_HEIGHT);
    g.fill({ color: 0x333333, alpha: 0.8 });
    // Fill
    const fillColor = pct > 0.5 ? 0x00cc00 : pct > 0.25 ? 0xcccc00 : 0xcc0000;
    g.rect(-HEALTH_BAR_WIDTH / 2, 0, HEALTH_BAR_WIDTH * pct, HEALTH_BAR_HEIGHT);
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
