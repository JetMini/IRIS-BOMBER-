/**
 * Polished 2D Cartoon HTML5 Canvas Renderer for IRIS BOMBER.
 * Draws rich themed arenas (Forest, Desert, Ice World, Volcano),
 * animated original characters with full cosmetic support, animated bombs,
 * layered explosions, floating power-ups, and particle effects.
 */
import {
  MAP_THEMES,
  POWERUP_DEFS,
  TileType,
  getCharacterById,
  type BombState,
  type CharacterDef,
  type CosmeticLoadout,
  type ExplosionState,
  type GameEvent,
  type GameState,
  type MapId,
  type PlayerState,
  type PowerUpItem,
} from '@iris-bomber/shared';
import { getCharacterSpriteFrame } from './SpriteLoader';
import {
  DEFAULT_3D_OUTFIT_MARKER,
  getBakedAvatarFrame,
  getBakedGlbFrame,
} from './avatarSpriteRegistry';
import { getPerformanceSettings } from '../services/performanceSettings';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

const MAX_PARTICLES_HIGH = 110;
const MAX_PARTICLES_BALANCED = 60;
const MAX_PARTICLES_LITE = 20;

export class CanvasRenderer {
  private particles: Particle[] = [];
  private time = 0;

  // Offscreen static arena tile cache (redrawn only when a block breaks or map/size changes)
  private tileCacheCanvas: HTMLCanvasElement | null = null;
  private tileCacheKey = '';
  private backdropCacheCanvas: HTMLCanvasElement | null = null;
  private backdropCacheKey = '';

  public reset(): void {
    this.particles.length = 0;
    this.time = 0;
    this.tileCacheKey = '';
    this.backdropCacheKey = '';
  }

  public spawnEvents(events: GameEvent[], tileSize: number): void {
    const quality = getPerformanceSettings().quality;
    const maxParticles =
      quality === 'lite'
        ? MAX_PARTICLES_LITE
        : quality === 'balanced'
        ? MAX_PARTICLES_BALANCED
        : MAX_PARTICLES_HIGH;
    const countScale = quality === 'lite' ? 0.35 : quality === 'balanced' ? 0.65 : 1;

    for (const ev of events) {
      if (ev.type === 'block_destroy' || ev.type === 'sudden_death_drop') {
        // Invalidate static tile cache whenever a block breaks or a Sudden Death wall slams down
        this.tileCacheKey = '';
      }
      if (ev.x === undefined || ev.y === undefined) continue;
      if (this.particles.length >= maxParticles) continue;

      const cx = (ev.x + 0.5) * tileSize;
      const cy = (ev.y + 0.5) * tileSize;

      if (ev.type === 'sudden_death_drop') {
        const count = Math.max(4, Math.round(8 * countScale));
        for (let i = 0; i < count && this.particles.length < maxParticles; i++) {
          const angle = (Math.PI * 2 * i) / count;
          const spd = 70 + Math.random() * 90;
          this.particles.push({
            x: cx,
            y: cy,
            vx: Math.cos(angle) * spd,
            vy: Math.sin(angle) * spd - 45,
            size: 2.5 + Math.random() * 2.5,
            color: i % 2 === 0 ? '#f87171' : '#cbd5e1',
            life: 0.36,
            maxLife: 0.36,
          });
        }
      } else if (ev.type === 'block_destroy') {
        const count = Math.max(3, Math.round(10 * countScale));
        for (let i = 0; i < count && this.particles.length < maxParticles; i++) {
          const angle = Math.random() * Math.PI * 2;
          const speed = 40 + Math.random() * 110;
          this.particles.push({
            x: cx,
            y: cy,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 30,
            size: 4 + Math.random() * 5,
            color: i % 2 === 0 ? '#fbbf24' : '#b45309',
            life: 0.45 + Math.random() * 0.2,
            maxLife: 0.65,
          });
        }
      } else if (ev.type === 'powerup_pickup') {
        const def = ev.powerUpType ? POWERUP_DEFS[ev.powerUpType] : null;
        const count = Math.max(4, Math.round(14 * countScale));
        for (let i = 0; i < count && this.particles.length < maxParticles; i++) {
          const angle = (i / count) * Math.PI * 2;
          const speed = 50 + Math.random() * 75;
          this.particles.push({
            x: cx,
            y: cy,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            size: 3 + Math.random() * 4,
            color: def?.color ?? '#facc15',
            life: 0.5,
            maxLife: 0.5,
          });
        }
      } else if (ev.type === 'player_defeat') {
        const count = Math.max(6, Math.round(20 * countScale));
        for (let i = 0; i < count && this.particles.length < maxParticles; i++) {
          const angle = Math.random() * Math.PI * 2;
          const speed = 50 + Math.random() * 130;
          this.particles.push({
            x: cx,
            y: cy,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            size: 4 + Math.random() * 5,
            color: i % 2 === 0 ? '#ffffff' : '#f43f5e',
            life: 0.65,
            maxLife: 0.65,
          });
        }
      }
    }
  }

  public render(
    ctx: CanvasRenderingContext2D,
    state: GameState,
    dt: number,
    localPlayerId?: string
  ): void {
    this.time += dt;
    const quality = getPerformanceSettings().quality;
    const width = ctx.canvas.width;
    const height = ctx.canvas.height;
    const tileSize = Math.floor(Math.min(width / state.cols, height / state.rows));
    const offsetX = Math.floor((width - tileSize * state.cols) / 2);
    const offsetY = Math.floor((height - tileSize * state.rows) / 2);

    // 0. Cached themed backdrop per map (zero per-frame gradient allocations)
    this.drawCachedBackdrop(ctx, state.mapId, width, height);

    ctx.save();
    ctx.translate(offsetX, offsetY);

    // 1. Blit cached floor, special tiles, walls, and destructible blocks in 1 drawImage call
    this.drawCachedArenaTiles(ctx, state, tileSize);

    // 2. Draw Volcano lava hazards & Sudden Death falling-block warning shadows
    if (state.hazards.length > 0) {
      this.drawLavaHazards(ctx, state, tileSize);
    }
    if (state.suddenDeathWarnings && state.suddenDeathWarnings.length > 0) {
      this.drawSuddenDeathWarnings(ctx, state, tileSize);
    }

    // 3. Draw floating power-ups
    for (const item of state.powerUps) {
      this.drawPowerUp(ctx, item, tileSize);
    }

    // 4. Draw bombs
    for (const bomb of state.bombs) {
      this.drawBomb(ctx, bomb, tileSize);
    }

    // 5. Draw explosions
    for (const exp of state.explosions) {
      this.drawExplosion(ctx, exp, tileSize);
    }

    // 6. Draw players sorted by Y for crisp 2.5D overlap
    const sortedPlayers = state.players.slice().sort((a, b) => a.y - b.y);
    for (const player of sortedPlayers) {
      if (!player.alive && player.defeatAnimTimer <= 0) continue;
      this.drawPlayer(ctx, player, tileSize, player.id === localPlayerId, state.status === 'finished');
    }

    // 7. Update & draw particles (swap-and-pop zero-GC loop)
    if (this.particles.length > 0) {
      this.updateAndDrawParticles(ctx, dt);
    }

    ctx.restore();

    // 8. Map-specific ambient environmental atmosphere overlay (skipped in Lite mode)
    if (quality !== 'lite') {
      this.drawAmbientAtmosphere(ctx, state.mapId, width, height, quality === 'balanced' ? 0.5 : 1);
    }
  }

  private computeTilesKey(state: GameState, ts: number): string {
    // Fast compact fingerprint of blocks AND walls (including Sudden Death closing walls)
    let count = 0;
    let checksum = 0;
    for (let y = 0; y < state.rows; y++) {
      const row = state.tiles[y];
      for (let x = 0; x < state.cols; x++) {
        const cell = row[x];
        if (cell === TileType.BLOCK || cell === TileType.WALL) {
          count++;
          checksum = (checksum * 31 + y * 23 + x * 7 + cell) | 0;
        }
      }
    }
    return `${state.mapId}:${state.cols}x${state.rows}:${ts}:${count}:${checksum}`;
  }

  private drawCachedBackdrop(
    ctx: CanvasRenderingContext2D,
    mapId: MapId,
    width: number,
    height: number
  ): void {
    const key = `${mapId}:${width}x${height}`;
    if (typeof document !== 'undefined') {
      if (!this.backdropCacheCanvas) {
        this.backdropCacheCanvas = document.createElement('canvas');
      }
      if (this.backdropCacheKey !== key) {
        this.backdropCacheCanvas.width = width;
        this.backdropCacheCanvas.height = height;
        const bCtx = this.backdropCacheCanvas.getContext('2d');
        if (bCtx) {
          this.drawMapBackdrop(bCtx, mapId, width, height);
          this.backdropCacheKey = key;
        }
      }
      if (this.backdropCacheKey === key) {
        ctx.drawImage(this.backdropCacheCanvas, 0, 0);
        return;
      }
    }
    this.drawMapBackdrop(ctx, mapId, width, height);
  }

  private drawCachedArenaTiles(ctx: CanvasRenderingContext2D, state: GameState, ts: number): void {
    const arenaW = ts * state.cols;
    const arenaH = ts * state.rows;
    const key = this.computeTilesKey(state, ts);

    if (typeof document !== 'undefined' && arenaW > 0 && arenaH > 0) {
      if (!this.tileCacheCanvas) {
        this.tileCacheCanvas = document.createElement('canvas');
      }
      if (this.tileCacheKey !== key) {
        this.tileCacheCanvas.width = arenaW;
        this.tileCacheCanvas.height = arenaH;
        const tCtx = this.tileCacheCanvas.getContext('2d');
        if (tCtx) {
          this.drawArenaTiles(tCtx, state, ts);
          this.tileCacheKey = key;
        }
      }
      if (this.tileCacheKey === key) {
        ctx.drawImage(this.tileCacheCanvas, 0, 0);
        return;
      }
    }
    this.drawArenaTiles(ctx, state, ts);
  }

  private drawMapBackdrop(
    ctx: CanvasRenderingContext2D,
    mapId: MapId,
    width: number,
    height: number
  ): void {
    const grad = ctx.createLinearGradient(0, 0, width, height);
    if (mapId === 'forest') {
      grad.addColorStop(0, '#0f3f21');
      grad.addColorStop(0.5, '#14532d');
      grad.addColorStop(1, '#064e3b');
    } else if (mapId === 'desert') {
      grad.addColorStop(0, '#92400e');
      grad.addColorStop(0.5, '#b45309');
      grad.addColorStop(1, '#78350f');
    } else if (mapId === 'ice') {
      grad.addColorStop(0, '#0c4a6e');
      grad.addColorStop(0.5, '#1e3a5f');
      grad.addColorStop(1, '#1d4ed8');
    } else if (mapId === 'cyber_city') {
      grad.addColorStop(0, '#090d24');
      grad.addColorStop(0.5, '#1e1b4b');
      grad.addColorStop(1, '#3b0764');
    } else if (mapId === 'sky_castle') {
      grad.addColorStop(0, '#1e3a8a');
      grad.addColorStop(0.5, '#4f46e5');
      grad.addColorStop(1, '#7c3aed');
    } else {
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 2.5);
      grad.addColorStop(0, '#450a0a');
      grad.addColorStop(0.5, pulse > 0.5 ? '#7f1d1d' : '#5b1010');
      grad.addColorStop(1, '#270909');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }

  private drawAmbientAtmosphere(
    ctx: CanvasRenderingContext2D,
    mapId: MapId,
    width: number,
    height: number,
    densityScale = 1
  ): void {
    ctx.save();
    if (mapId === 'forest') {
      // Drifting sunlit fireflies / pollen motes
      const count = Math.max(6, Math.round(16 * densityScale));
      for (let i = 0; i < count; i++) {
        const x = ((i * 97 + this.time * (14 + (i % 5) * 3)) % (width + 20)) - 10;
        const y = ((i * 71 + Math.sin(this.time * 1.4 + i) * 26) % height + height) % height;
        const alpha = 0.25 + 0.35 * Math.sin(this.time * 3 + i);
        ctx.fillStyle = `rgba(254, 240, 138, ${alpha})`;
        ctx.beginPath();
        ctx.arc(x, y, 2.5 + (i % 2), 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (mapId === 'desert') {
      // Warm drifting golden sand streaks
      ctx.strokeStyle = 'rgba(254, 243, 199, 0.2)';
      ctx.lineWidth = 1.5;
      const count = Math.max(5, Math.round(12 * densityScale));
      for (let i = 0; i < count; i++) {
        const x = ((i * 113 + this.time * (55 + (i % 4) * 12)) % (width + 60)) - 30;
        const y = (i * 63 + 25) % height;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 28, y + 3);
        ctx.stroke();
      }
    } else if (mapId === 'ice') {
      // Gently falling snowflakes
      ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
      const count = Math.max(8, Math.round(24 * densityScale));
      for (let i = 0; i < count; i++) {
        const x = ((i * 83 + Math.sin(this.time + i) * 18) % width + width) % width;
        const y = (i * 59 + this.time * (26 + (i % 4) * 8)) % height;
        ctx.beginPath();
        ctx.arc(x, y, 1.8 + (i % 3) * 0.8, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (mapId === 'cyber_city') {
      // Drifting cyan/pink neon data sparks
      const count = Math.max(6, Math.round(18 * densityScale));
      for (let i = 0; i < count; i++) {
        const x = ((i * 93 + this.time * (32 + (i % 4) * 8)) % width + width) % width;
        const y = (i * 53 + 20) % height;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(34, 211, 238, 0.55)' : 'rgba(244, 114, 182, 0.55)';
        ctx.fillRect(x, y, 8, 2.5);
      }
    } else if (mapId === 'sky_castle') {
      // Twinkling golden sky-castle stardust
      const count = Math.max(8, Math.round(20 * densityScale));
      for (let i = 0; i < count; i++) {
        const x = ((i * 79 + Math.sin(this.time + i) * 16) % width + width) % width;
        const y = ((i * 67 + this.time * 12) % height + height) % height;
        const alpha = 0.3 + 0.45 * Math.sin(this.time * 4 + i);
        ctx.fillStyle = `rgba(253, 224, 71, ${alpha})`;
        ctx.beginPath();
        ctx.arc(x, y, 2.2 + (i % 2), 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (mapId === 'volcano') {
      // Rising glowing magma embers
      const count = Math.max(8, Math.round(20 * densityScale));
      for (let i = 0; i < count; i++) {
        const x = ((i * 89 + Math.sin(this.time * 2 + i) * 22) % width + width) % width;
        const y = height - ((i * 61 + this.time * (34 + (i % 4) * 10)) % height);
        const alpha = 0.35 + 0.45 * Math.sin(this.time * 5 + i);
        ctx.fillStyle = i % 2 === 0 ? `rgba(251, 146, 60, ${alpha})` : `rgba(254, 240, 138, ${alpha})`;
        ctx.beginPath();
        ctx.arc(x, y, 2 + (i % 2) * 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private drawArenaTiles(ctx: CanvasRenderingContext2D, state: GameState, ts: number): void {
    const theme = MAP_THEMES[state.mapId];
    const p = theme.palette;

    for (let y = 0; y < state.rows; y++) {
      for (let x = 0; x < state.cols; x++) {
        const px = x * ts;
        const py = y * ts;
        const tile = state.tiles[y][x];

        // Checkerboard floor base
        ctx.fillStyle = (x + y) % 2 === 0 ? p.floorA : p.floorB;
        ctx.fillRect(px, py, ts, ts);

        // Subtle environmental floor details
        this.drawFloorDetail(ctx, state.mapId, x, y, px, py, ts);

        if (tile === TileType.ICE) {
          this.drawIcePatch(ctx, px, py, ts);
        } else if (tile === TileType.LAVA_VENT) {
          this.drawLavaVentBase(ctx, px, py, ts);
        } else if (tile === TileType.WALL) {
          this.drawWallTile(ctx, state.mapId, px, py, ts);
        } else if (tile === TileType.BLOCK) {
          this.drawDestructibleBlock(ctx, state.mapId, px, py, ts);
        }
      }
    }
  }

  private drawFloorDetail(
    ctx: CanvasRenderingContext2D,
    mapId: MapId,
    gx: number,
    gy: number,
    px: number,
    py: number,
    ts: number
  ): void {
    const hash = (gx * 37 + gy * 17) % 11;
    if (hash > 2) return;

    ctx.save();
    if (mapId === 'forest') {
      // Tiny grass blades / flowers
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.arc(px + ts * 0.25, py + ts * 0.72, ts * 0.06, 0, Math.PI * 2);
      ctx.arc(px + ts * 0.34, py + ts * 0.68, ts * 0.05, 0, Math.PI * 2);
      ctx.fill();
      if (hash === 0) {
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(px + ts * 0.72, py + ts * 0.28, ts * 0.06, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (mapId === 'desert') {
      // Sand pebbles
      ctx.fillStyle = 'rgba(180, 83, 9, 0.25)';
      ctx.beginPath();
      ctx.ellipse(px + ts * 0.65, py + ts * 0.7, ts * 0.1, ts * 0.05, 0.3, 0, Math.PI * 2);
      ctx.fill();
    } else if (mapId === 'ice') {
      // Snow sparkle
      ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.fillRect(px + ts * 0.22, py + ts * 0.25, ts * 0.08, ts * 0.08);
    } else if (mapId === 'cyber_city') {
      // Subtle neon floor circuit line
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.22)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(px + ts * 0.15, py + ts * 0.15, ts * 0.7, ts * 0.7);
    } else if (mapId === 'sky_castle') {
      // Subtle marble gold inlay dot
      ctx.fillStyle = 'rgba(250, 204, 21, 0.35)';
      ctx.beginPath();
      ctx.arc(px + ts * 0.5, py + ts * 0.5, ts * 0.07, 0, Math.PI * 2);
      ctx.fill();
    } else if (mapId === 'volcano') {
      // Glowing ember crack
      ctx.strokeStyle = 'rgba(249, 115, 22, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(px + ts * 0.2, py + ts * 0.7);
      ctx.lineTo(px + ts * 0.48, py + ts * 0.52);
      ctx.lineTo(px + ts * 0.72, py + ts * 0.6);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawIcePatch(ctx: CanvasRenderingContext2D, px: number, py: number, ts: number): void {
    ctx.save();
    ctx.fillStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.fillRect(px + 2, py + 2, ts - 4, ts - 4);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px + ts * 0.2, py + ts * 0.3);
    ctx.lineTo(px + ts * 0.45, py + ts * 0.15);
    ctx.moveTo(px + ts * 0.55, py + ts * 0.82);
    ctx.lineTo(px + ts * 0.82, py + ts * 0.58);
    ctx.stroke();
    ctx.restore();
  }

  private drawLavaVentBase(ctx: CanvasRenderingContext2D, px: number, py: number, ts: number): void {
    ctx.save();
    ctx.fillStyle = '#1f1f24';
    ctx.beginPath();
    ctx.arc(px + ts / 2, py + ts / 2, ts * 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#991b1b';
    ctx.beginPath();
    ctx.arc(px + ts / 2, py + ts / 2, ts * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawSuddenDeathWarnings(
    ctx: CanvasRenderingContext2D,
    state: GameState,
    ts: number
  ): void {
    const warnings = state.suddenDeathWarnings;
    if (!warnings) return;

    for (const w of warnings) {
      const px = w.gridX * ts;
      const py = w.gridY * ts;
      const cx = px + ts * 0.5;
      const cy = py + ts * 0.5;
      const p = Math.max(0, Math.min(1, w.progress));
      const pulse = 0.55 + 0.45 * Math.sin(this.time * 22);

      ctx.save();
      // Pulsing crimson hazard tile frame
      ctx.fillStyle = `rgba(239, 68, 68, ${0.18 + p * 0.34})`;
      ctx.fillRect(px + 2, py + 2, ts - 4, ts - 4);
      ctx.strokeStyle = `rgba(254, 202, 202, ${0.5 + pulse * 0.5})`;
      ctx.lineWidth = 2;
      ctx.strokeRect(px + 3, py + 3, ts - 6, ts - 6);

      // Growing dark falling-block shadow + target X
      const shadowR = ts * (0.14 + p * 0.3);
      ctx.fillStyle = `rgba(15, 23, 42, ${0.35 + p * 0.45})`;
      ctx.beginPath();
      ctx.ellipse(cx, cy, shadowR, shadowR * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2;
      const cross = ts * 0.18;
      ctx.beginPath();
      ctx.moveTo(cx - cross, cy - cross);
      ctx.lineTo(cx + cross, cy + cross);
      ctx.moveTo(cx + cross, cy - cross);
      ctx.lineTo(cx - cross, cy + cross);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawLavaHazards(ctx: CanvasRenderingContext2D, state: GameState, ts: number): void {
    for (const h of state.hazards) {
      const cx = (h.gridX + 0.5) * ts;
      const cy = (h.gridY + 0.5) * ts;
      if (h.phase === 'warning') {
        const pulse = 0.5 + 0.5 * Math.sin(this.time * 18);
        ctx.save();
        ctx.strokeStyle = `rgba(250, 204, 21, ${0.5 + pulse * 0.5})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(cx, cy, ts * (0.34 + pulse * 0.08), 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = `rgba(239, 68, 68, ${0.3 + pulse * 0.4})`;
        ctx.beginPath();
        ctx.arc(cx, cy, ts * 0.28, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (h.phase === 'active') {
        ctx.save();
        const grad = ctx.createRadialGradient(cx, cy, ts * 0.05, cx, cy, ts * 0.48);
        grad.addColorStop(0, '#fef08a');
        grad.addColorStop(0.5, '#f97316');
        grad.addColorStop(1, 'rgba(220, 38, 38, 0.85)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, ts * 0.48, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  private drawWallTile(
    ctx: CanvasRenderingContext2D,
    mapId: MapId,
    px: number,
    py: number,
    ts: number
  ): void {
    const p = MAP_THEMES[mapId].palette;
    const pad = 1.5;

    ctx.save();
    // 2.5D side shadow base
    ctx.fillStyle = p.wallSide;
    this.roundRect(ctx, px + pad, py + pad, ts - pad * 2, ts - pad * 2, 6);
    ctx.fill();

    // Raised top cap
    ctx.fillStyle = p.wallTop;
    this.roundRect(ctx, px + pad, py + pad, ts - pad * 2, ts - pad * 2 - ts * 0.16, 6);
    ctx.fill();

    // Theme-specific ornament on wall
    if (mapId === 'forest') {
      // Lush tree canopy puffs
      ctx.fillStyle = '#15803d';
      ctx.beginPath();
      ctx.arc(px + ts * 0.5, py + ts * 0.42, ts * 0.32, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = p.wallAccent;
      ctx.beginPath();
      ctx.arc(px + ts * 0.38, py + ts * 0.32, ts * 0.11, 0, Math.PI * 2);
      ctx.fill();
    } else if (mapId === 'desert') {
      // Carved sandstone bevel
      ctx.strokeStyle = p.wallAccent;
      ctx.lineWidth = 2;
      ctx.strokeRect(px + ts * 0.2, py + ts * 0.18, ts * 0.6, ts * 0.48);
    } else if (mapId === 'ice') {
      // Ice crystal shine
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.moveTo(px + ts * 0.2, py + ts * 0.2);
      ctx.lineTo(px + ts * 0.65, py + ts * 0.2);
      ctx.lineTo(px + ts * 0.35, py + ts * 0.55);
      ctx.closePath();
      ctx.fill();
    } else if (mapId === 'cyber_city') {
      // Neon glowing cyber wall circuit border
      ctx.strokeStyle = p.wallAccent;
      ctx.lineWidth = 2;
      ctx.strokeRect(px + ts * 0.16, py + ts * 0.14, ts * 0.68, ts * 0.54);
      ctx.fillStyle = '#f472b6';
      ctx.fillRect(px + ts * 0.42, py + ts * 0.34, ts * 0.16, ts * 0.14);
    } else if (mapId === 'sky_castle') {
      // Castle battlement gold crest
      ctx.strokeStyle = p.wallAccent;
      ctx.lineWidth = 2;
      ctx.strokeRect(px + ts * 0.2, py + ts * 0.16, ts * 0.6, ts * 0.48);
      ctx.fillStyle = p.wallAccent;
      ctx.beginPath();
      ctx.arc(px + ts * 0.5, py + ts * 0.4, ts * 0.11, 0, Math.PI * 2);
      ctx.fill();
    } else if (mapId === 'volcano') {
      // Obsidian rivets & glowing magma vein
      ctx.strokeStyle = p.wallAccent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px + ts * 0.25, py + ts * 0.25);
      ctx.lineTo(px + ts * 0.55, py + ts * 0.45);
      ctx.lineTo(px + ts * 0.75, py + ts * 0.35);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawDestructibleBlock(
    ctx: CanvasRenderingContext2D,
    mapId: MapId,
    px: number,
    py: number,
    ts: number
  ): void {
    const p = MAP_THEMES[mapId].palette;
    const pad = 3;

    ctx.save();
    // Side base
    ctx.fillStyle = p.blockSide;
    this.roundRect(ctx, px + pad, py + pad, ts - pad * 2, ts - pad * 2, 6);
    ctx.fill();

    // Top face
    ctx.fillStyle = p.blockTop;
    this.roundRect(ctx, px + pad, py + pad, ts - pad * 2, ts - pad * 2 - ts * 0.14, 6);
    ctx.fill();

    if (mapId === 'forest') {
      // Wooden crate planks & diagonal brace
      ctx.strokeStyle = p.blockSide;
      ctx.lineWidth = 2;
      ctx.strokeRect(px + ts * 0.2, py + ts * 0.18, ts * 0.6, ts * 0.5);
      ctx.beginPath();
      ctx.moveTo(px + ts * 0.2, py + ts * 0.18);
      ctx.lineTo(px + ts * 0.8, py + ts * 0.68);
      ctx.stroke();
    } else if (mapId === 'desert') {
      // Desert rock + tiny cartoon cactus
      ctx.fillStyle = '#16a34a';
      this.roundRect(ctx, px + ts * 0.42, py + ts * 0.2, ts * 0.16, ts * 0.45, 4);
      ctx.fill();
      ctx.fillRect(px + ts * 0.3, py + ts * 0.34, ts * 0.12, ts * 0.08);
      ctx.fillRect(px + ts * 0.58, py + ts * 0.38, ts * 0.12, ts * 0.08);
    } else if (mapId === 'ice') {
      // Frosted ice cube cracks
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px + ts * 0.22, py + ts * 0.24);
      ctx.lineTo(px + ts * 0.5, py + ts * 0.24);
      ctx.moveTo(px + ts * 0.22, py + ts * 0.24);
      ctx.lineTo(px + ts * 0.22, py + ts * 0.5);
      ctx.stroke();
    } else if (mapId === 'cyber_city') {
      // Energy core cyber crate
      ctx.strokeStyle = p.blockAccent;
      ctx.lineWidth = 2;
      ctx.strokeRect(px + ts * 0.22, py + ts * 0.2, ts * 0.56, ts * 0.46);
      ctx.fillStyle = '#22d3ee';
      ctx.beginPath();
      ctx.arc(px + ts * 0.5, py + ts * 0.43, ts * 0.12, 0, Math.PI * 2);
      ctx.fill();
    } else if (mapId === 'sky_castle') {
      // Gilded treasure chest crate
      ctx.strokeStyle = p.blockAccent;
      ctx.lineWidth = 2.2;
      ctx.strokeRect(px + ts * 0.2, py + ts * 0.2, ts * 0.6, ts * 0.46);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(px + ts * 0.44, py + ts * 0.35, ts * 0.12, ts * 0.14);
    } else if (mapId === 'volcano') {
      // Cracked volcanic rock with glowing core
      ctx.strokeStyle = p.blockAccent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px + ts * 0.3, py + ts * 0.25);
      ctx.lineTo(px + ts * 0.5, py + ts * 0.5);
      ctx.lineTo(px + ts * 0.72, py + ts * 0.3);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawPowerUp(ctx: CanvasRenderingContext2D, item: PowerUpItem, ts: number): void {
    const def = POWERUP_DEFS[item.type];
    const cx = (item.gridX + 0.5) * ts;
    const bob = Math.sin(this.time * 5 + item.gridX) * (ts * 0.06);
    const cy = (item.gridY + 0.5) * ts + bob;
    const size = ts * 0.66;

    ctx.save();
    // Soft ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(cx, (item.gridY + 0.84) * ts, ts * 0.24, ts * 0.09, 0, 0, Math.PI * 2);
    ctx.fill();

    // Glowing badge card
    ctx.fillStyle = def.bgColor;
    ctx.strokeStyle = def.color;
    ctx.lineWidth = 2.5;
    this.roundRect(ctx, cx - size / 2, cy - size / 2, size, size, 8);
    ctx.fill();
    ctx.stroke();

    // Unique icon symbol per power-up
    ctx.fillStyle = def.color;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.font = `900 ${Math.round(ts * 0.32)}px Nunito, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const iconMap: Record<PowerUpItem['type'], string> = {
      speed_boots: '⚡',
      bomb_up: '💣',
      fire_up: '🔥',
      bomb_kick: '🥾',
      shield: '🛡',
      remote_bomb: '📡',
      max_fire: '💥',
      heart: '❤',
    };
    ctx.fillText(iconMap[item.type], cx, cy + 1);
    ctx.restore();
  }

  private drawBomb(ctx: CanvasRenderingContext2D, bomb: BombState, ts: number): void {
    const cx = bomb.x * ts;
    const cy = bomb.y * ts;
    const urgency = 1 - Math.max(0, bomb.timer / bomb.maxTimer);
    const pulseSpeed = 8 + urgency * 18;
    const scale = 1 + Math.sin(this.time * pulseSpeed) * (0.06 + urgency * 0.08);
    const radius = ts * 0.34 * scale;

    ctx.save();
    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + ts * 0.3, ts * 0.3, ts * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();

    // Bomb skin styling
    let bodyColor = '#1e293b';
    let rimColor = '#475569';
    let sparkColor = '#facc15';
    if (bomb.skin === 'bomb_neon') {
      bodyColor = '#0e7490';
      rimColor = '#22d3ee';
      sparkColor = '#67e8f9';
    } else if (bomb.skin === 'bomb_star') {
      bodyColor = '#ca8a04';
      rimColor = '#fef08a';
      sparkColor = '#ffffff';
    } else if (bomb.skin === 'bomb_melon') {
      bodyColor = '#15803d';
      rimColor = '#4ade80';
      sparkColor = '#fb7185';
    }

    // Danger red glow when about to explode
    if (urgency > 0.72) {
      ctx.fillStyle = 'rgba(239, 68, 68, 0.38)';
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 1.32, 0, Math.PI * 2);
      ctx.fill();
    }

    // Main bomb orb
    ctx.fillStyle = bodyColor;
    ctx.strokeStyle = rimColor;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Glossy cartoon highlight
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.ellipse(cx - radius * 0.3, cy - radius * 0.3, radius * 0.24, radius * 0.15, -0.6, 0, Math.PI * 2);
    ctx.fill();

    // Fuse cap & animated spark
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(cx - radius * 0.2, cy - radius * 1.15, radius * 0.4, radius * 0.24);

    if (bomb.isRemote) {
      // Blinking magenta remote LED
      ctx.fillStyle = Math.sin(this.time * 12) > 0 ? '#f472b6' : '#831843';
      ctx.beginPath();
      ctx.arc(cx, cy + radius * 0.1, radius * 0.24, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(cx, cy - radius * 1.15);
      ctx.quadraticCurveTo(cx + radius * 0.45, cy - radius * 1.45, cx + radius * 0.65, cy - radius * 1.25);
      ctx.stroke();

      // Spark star
      ctx.fillStyle = sparkColor;
      ctx.beginPath();
      ctx.arc(
        cx + radius * 0.65,
        cy - radius * 1.25,
        radius * (0.22 + Math.random() * 0.12),
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
    ctx.restore();
  }

  private drawExplosion(ctx: CanvasRenderingContext2D, exp: ExplosionState, ts: number): void {
    const progress = 1 - exp.timer / exp.maxTimer;
    const alpha = Math.max(0, Math.min(1, (1 - progress) * 1.5));
    const widthScale = progress < 0.25 ? 0.75 + progress : 1.0 - (progress - 0.25) * 0.45;

    let outerColor = '#ea580c';
    let midColor = '#fb923c';
    let coreColor = '#fef9c3';
    if (exp.skin === 'exp_cyber') {
      outerColor = '#7c3aed';
      midColor = '#06b6d4';
      coreColor = '#e0f2fe';
    } else if (exp.skin === 'exp_rainbow') {
      const hue = (this.time * 320) % 360;
      outerColor = `hsl(${hue}, 90%, 55%)`;
      midColor = `hsl(${(hue + 60) % 360}, 95%, 65%)`;
      coreColor = '#ffffff';
    } else if (exp.skin === 'exp_frost') {
      outerColor = '#2563eb';
      midColor = '#38bdf8';
      coreColor = '#f0f9ff';
    }

    ctx.save();
    ctx.globalAlpha = alpha;
    for (const cell of exp.cells) {
      const cx = (cell.x + 0.5) * ts;
      const cy = (cell.y + 0.5) * ts;
      const r = ts * 0.46 * widthScale;

      ctx.fillStyle = outerColor;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = midColor;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.72, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = coreColor;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.38, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawPlayer(
    ctx: CanvasRenderingContext2D,
    player: PlayerState,
    ts: number,
    isLocal: boolean,
    matchFinished: boolean
  ): void {
    const cx = player.x * ts;
    const cy = player.y * ts;
    const charDef = getCharacterById(player.characterId);

    ctx.save();

    // Invulnerability blink
    if (player.invulnerableTimer > 0 && Math.floor(this.time * 16) % 2 === 0) {
      ctx.globalAlpha = 0.45;
    }

    // Defeat spin-out animation
    if (!player.alive) {
      const t = player.defeatAnimTimer;
      ctx.globalAlpha = Math.max(0, t);
      ctx.translate(cx, cy - (1 - t) * ts * 0.8);
      ctx.rotate((1 - t) * Math.PI * 3);
      ctx.scale(t, t);
      const equipped3d =
        player.avatarEquipped ?? (player.isBot ? DEFAULT_3D_OUTFIT_MARKER : undefined);
      drawCartoonCharacter(
        ctx,
        charDef,
        player.cosmetics,
        0,
        0,
        ts * 0.44,
        player.facing,
        0,
        false,
        equipped3d
      );
      ctx.restore();
      return;
    }

    // Team color helper (Red / Green / Blue / Yellow)
    const teamColor =
      player.team === 'red'
        ? '#ef4444'
        : player.team === 'green'
        ? '#22c55e'
        : player.team === 'blue'
        ? '#3b82f6'
        : player.team === 'yellow'
        ? '#eab308'
        : null;
    const teamBg =
      player.team === 'red'
        ? 'rgba(220, 38, 38, 0.92)'
        : player.team === 'green'
        ? 'rgba(22, 163, 74, 0.92)'
        : player.team === 'blue'
        ? 'rgba(37, 99, 235, 0.92)'
        : player.team === 'yellow'
        ? 'rgba(202, 138, 4, 0.94)'
        : null;

    // Team ring or local player highlight under feet
    if (teamColor) {
      ctx.strokeStyle = teamColor;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(cx, cy + ts * 0.34, ts * 0.36, ts * 0.16, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (isLocal) {
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(cx, cy + ts * 0.34, ts * 0.36, ts * 0.16, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Victory bounce when match ends and player survived
    const victoryBounce = matchFinished ? Math.abs(Math.sin(this.time * 9)) * ts * 0.22 : 0;
    const placeSquash = player.placeBombAnimTimer > 0 ? 1.12 : 1.0;

    ctx.translate(cx, cy - victoryBounce);
    ctx.scale(placeSquash, 2 - placeSquash);

    const equipped3d =
      player.avatarEquipped ?? (player.isBot ? DEFAULT_3D_OUTFIT_MARKER : undefined);
    drawCartoonCharacter(
      ctx,
      charDef,
      player.cosmetics,
      0,
      0,
      ts * 0.44,
      player.facing,
      player.animTime,
      player.isMoving,
      equipped3d
    );
    ctx.restore();

    // Shield bubble overlay
    if (player.shieldTimer > 0) {
      ctx.save();
      ctx.strokeStyle = '#2dd4bf';
      ctx.fillStyle = 'rgba(45, 212, 191, 0.2)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cx, cy - ts * 0.05, ts * 0.48, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Overhead nameplate with prominent Team Color banner above head
    ctx.save();
    const fontSize = Math.max(10, Math.round(ts * 0.22));
    ctx.font = `800 ${fontSize}px Nunito, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const labelOffset = charDef.avatar3dId ? 0.92 : 0.72;
    const labelY = cy - ts * labelOffset - victoryBounce;
    const pillH = Math.max(16, Math.round(ts * 0.3));
    const displayText =
      player.team !== 'none'
        ? `[${player.team.toUpperCase()}] ${player.name}`
        : player.name;
    const dotR = 3.5;
    const padX = 10;
    const textW = ctx.measureText(displayText).width + padX * 2 + dotR * 2 + 4;
    const pillX = cx - textW / 2;
    const pillY = labelY - pillH / 2;

    if (teamBg && teamColor) {
      // Vibrant Team-Colored pill above character's head
      ctx.fillStyle = teamBg;
      ctx.strokeStyle = isLocal ? '#fde047' : '#ffffff';
      ctx.lineWidth = isLocal ? 2 : 1.5;
      this.roundRect(ctx, pillX, pillY, textW, pillH, 8);
      ctx.fill();
      ctx.stroke();

      // Downward pointer arrow in team color pointing to the character's head
      ctx.fillStyle = teamColor;
      ctx.beginPath();
      ctx.moveTo(cx - 5, pillY + pillH);
      ctx.lineTo(cx + 5, pillY + pillH);
      ctx.lineTo(cx, pillY + pillH + 5);
      ctx.closePath();
      ctx.fill();

      // Bright team swatch dot inside pill
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(pillX + padX, labelY, dotR, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.fillText(displayText, cx + dotR, labelY + 0.5);
    } else {
      // Non-team mode: dark pill with character's color border & dot
      ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
      ctx.strokeStyle = isLocal ? '#facc15' : player.color;
      ctx.lineWidth = 1.6;
      this.roundRect(ctx, pillX, pillY, textW, pillH, 7);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = player.color;
      ctx.beginPath();
      ctx.arc(pillX + padX, labelY, dotR, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = isLocal ? '#fde047' : '#ffffff';
      ctx.fillText(displayText, cx + dotR, labelY + 0.5);
    }
    ctx.restore();
  }

  private updateAndDrawParticles(ctx: CanvasRenderingContext2D, dt: number): void {
    ctx.save();
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        // O(1) swap-and-pop avoids shifting arrays in GC
        const lastIdx = this.particles.length - 1;
        if (i !== lastIdx) {
          this.particles[i] = this.particles[lastIdx];
        }
        this.particles.pop();
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 180 * dt; // Light gravity
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private roundRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
  ): void {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  }
}

/**
 * Shared standalone cartoon character drawer used by both the live arena renderer
 * and the UI Character Select / Cosmetic Customization preview canvases.
 */
export function drawCartoonCharacter(
  ctx: CanvasRenderingContext2D,
  charDef: CharacterDef,
  cosmetics: CosmeticLoadout,
  cx: number,
  cy: number,
  radius: number,
  facing: 'up' | 'down' | 'left' | 'right',
  animTime: number,
  isMoving: boolean,
  avatarEquipped?: Record<string, string | null>
): void {
  // 1. If this character is a 3D Universal Avatar from Avatar Studio, render its baked 3D directional sprite!
  if (charDef.avatar3dId) {
    const baked = getBakedAvatarFrame(
      charDef.avatar3dId,
      facing,
      animTime,
      isMoving,
      avatarEquipped
    );
    if (baked) {
      const idleBreath = isMoving ? 0 : Math.sin(animTime * 1.4) * radius * 0.035;
      const drawH = radius * 2.95;
      const aspect = baked.width / baked.height;
      const drawW = drawH * aspect;

      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + radius * 0.78, radius * 0.62, radius * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.translate(cx, cy + radius * 0.86 - idleBreath);
      ctx.drawImage(baked, -drawW / 2, -drawH, drawW, drawH);
      ctx.restore();
      return;
    }
  }

  // 1b. If this character uses a standalone 3D .glb model, render its auto-fitted baked 3D sprite!
  if (charDef.model3dPath) {
    const baked = getBakedGlbFrame(charDef.model3dPath, facing, animTime, isMoving);
    if (baked) {
      const idleBreath = isMoving ? 0 : Math.sin(animTime * 1.4) * radius * 0.035;
      const drawH = radius * 2.85;
      const aspect = baked.width / baked.height;
      const drawW = drawH * aspect;

      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + radius * 0.78, radius * 0.62, radius * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.translate(cx, cy + radius * 0.86 - idleBreath);
      ctx.drawImage(baked, -drawW / 2, -drawH, drawW, drawH);
      ctx.restore();
      return;
    }
  }

  // 2. If this character uses custom directional PNG walk sprites, render them smoothly & anatomically centered!
  if (charDef.spriteBasePath) {
    const spriteRes = getCharacterSpriteFrame(charDef.spriteBasePath, facing, animTime, isMoving);
    if (spriteRes) {
      const { image: sprite, spineOffsetRatioX } = spriteRes;
      const idleBreath = isMoving ? 0 : Math.sin(animTime * 1.2) * radius * 0.04;
      const drawH = radius * 2.45;
      const aspect = sprite.naturalWidth / sprite.naturalHeight;
      const drawW = drawH * aspect;
      const shiftX = -spineOffsetRatioX * drawW;

      ctx.save();
      ctx.translate(cx, cy - radius * 0.08 - idleBreath);
      ctx.drawImage(sprite, -drawW / 2 + shiftX, -drawH * 0.56, drawW, drawH);
      ctx.restore();
      return;
    }
  }

  const walkSwing = isMoving ? Math.sin(animTime) : 0;
  const bob = isMoving ? Math.abs(Math.sin(animTime)) * radius * 0.18 : Math.sin(animTime) * radius * 0.05;

  ctx.save();
  ctx.translate(cx, cy - bob);

  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath();
  ctx.ellipse(0, radius * 0.8 + bob, radius * 0.72, radius * 0.28, 0, 0, Math.PI * 2);
  ctx.fill();

  // Back accessories (Wings, Cape, Jetpack)
  if (cosmetics.accessory === 'acc_wings') {
    ctx.fillStyle = 'rgba(168, 85, 247, 0.75)';
    ctx.beginPath();
    ctx.ellipse(-radius * 0.9, 0, radius * 0.45, radius * 0.26, -0.35, 0, Math.PI * 2);
    ctx.ellipse(radius * 0.9, 0, radius * 0.45, radius * 0.26, 0.35, 0, Math.PI * 2);
    ctx.fill();
  } else if (cosmetics.accessory === 'acc_backpack') {
    ctx.fillStyle = '#64748b';
    ctx.beginPath();
    ctx.roundRect(-radius * 0.65, -radius * 0.1, radius * 1.3, radius * 0.7, 4);
    ctx.fill();
  }

  if (cosmetics.clothing === 'clothing_cape') {
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.moveTo(-radius * 0.6, 0);
    ctx.lineTo(radius * 0.6, 0);
    ctx.lineTo(radius * 0.85, radius * 0.85);
    ctx.lineTo(-radius * 0.85, radius * 0.85);
    ctx.closePath();
    ctx.fill();
  }

  // Animated shoes / feet
  let shoeColor = '#334155';
  if (cosmetics.shoes === 'shoes_flame') shoeColor = '#ef4444';
  if (cosmetics.shoes === 'shoes_neon') shoeColor = '#06b6d4';

  ctx.fillStyle = shoeColor;
  ctx.beginPath();
  ctx.ellipse(-radius * 0.34, radius * 0.68 + walkSwing * radius * 0.18, radius * 0.26, radius * 0.18, 0, 0, Math.PI * 2);
  ctx.ellipse(radius * 0.34, radius * 0.68 - walkSwing * radius * 0.18, radius * 0.26, radius * 0.18, 0, 0, Math.PI * 2);
  ctx.fill();

  // Body / clothing tunic
  let bodyColor = charDef.primaryColor;
  let trimColor = charDef.accentColor;
  if (cosmetics.clothing === 'clothing_cyber') {
    bodyColor = '#0f172a';
    trimColor = '#22d3ee';
  } else if (cosmetics.clothing === 'clothing_hoodie') {
    bodyColor = '#10b981';
    trimColor = '#ecfdf5';
  }

  ctx.fillStyle = bodyColor;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = Math.max(1.5, radius * 0.09);
  ctx.beginPath();
  ctx.roundRect(-radius * 0.58, radius * 0.02, radius * 1.16, radius * 0.68, radius * 0.32);
  ctx.fill();
  ctx.stroke();

  // Belt / trim stripe
  ctx.fillStyle = trimColor;
  ctx.fillRect(-radius * 0.54, radius * 0.35, radius * 1.08, radius * 0.14);

  // Scarf accessory
  if (cosmetics.accessory === 'acc_scarf') {
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.roundRect(-radius * 0.62, -radius * 0.02, radius * 1.24, radius * 0.22, 5);
    ctx.fill();
  }

  // Head helmet / dome
  ctx.fillStyle = charDef.secondaryColor;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = Math.max(1.5, radius * 0.09);
  ctx.beginPath();
  ctx.arc(0, -radius * 0.26, radius * 0.62, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Unique character ear / top crest style
  drawCharacterCrest(ctx, charDef, radius);

  // Expressive face / visor
  if (facing !== 'up') {
    const faceOffsetX = facing === 'left' ? -radius * 0.16 : facing === 'right' ? radius * 0.16 : 0;
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.roundRect(faceOffsetX - radius * 0.4, -radius * 0.46, radius * 0.8, radius * 0.4, radius * 0.18);
    ctx.fill();

    // Glowing arcade eyes
    ctx.fillStyle = charDef.visorColor;
    ctx.beginPath();
    ctx.ellipse(faceOffsetX - radius * 0.16, -radius * 0.27, radius * 0.09, radius * 0.13, 0, 0, Math.PI * 2);
    ctx.ellipse(faceOffsetX + radius * 0.16, -radius * 0.27, radius * 0.09, radius * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();

    // Glasses cosmetic
    if (cosmetics.glasses === 'glasses_shades') {
      ctx.fillStyle = '#020617';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.6;
      ctx.fillRect(faceOffsetX - radius * 0.42, -radius * 0.36, radius * 0.36, radius * 0.2);
      ctx.fillRect(faceOffsetX + radius * 0.06, -radius * 0.36, radius * 0.36, radius * 0.2);
      ctx.strokeRect(faceOffsetX - radius * 0.42, -radius * 0.36, radius * 0.36, radius * 0.2);
      ctx.strokeRect(faceOffsetX + radius * 0.06, -radius * 0.36, radius * 0.36, radius * 0.2);
    } else if (cosmetics.glasses === 'glasses_goggles') {
      ctx.strokeStyle = '#d97706';
      ctx.fillStyle = 'rgba(103, 232, 249, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(faceOffsetX - radius * 0.19, -radius * 0.26, radius * 0.15, 0, Math.PI * 2);
      ctx.arc(faceOffsetX + radius * 0.19, -radius * 0.26, radius * 0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (cosmetics.glasses === 'glasses_star') {
      ctx.fillStyle = '#ec4899';
      ctx.beginPath();
      ctx.arc(faceOffsetX - radius * 0.2, -radius * 0.27, radius * 0.16, 0, Math.PI * 2);
      ctx.arc(faceOffsetX + radius * 0.2, -radius * 0.27, radius * 0.16, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Hat cosmetic
  drawHatCosmetic(ctx, cosmetics.hat, radius);

  ctx.restore();
}

function drawCharacterCrest(
  ctx: CanvasRenderingContext2D,
  charDef: CharacterDef,
  r: number
): void {
  ctx.save();
  ctx.fillStyle = charDef.primaryColor;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = Math.max(1.2, r * 0.07);

  switch (charDef.earStyle) {
    case 'antenna':
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.88);
      ctx.lineTo(0, -r * 1.15);
      ctx.stroke();
      ctx.fillStyle = charDef.accentColor;
      ctx.beginPath();
      ctx.arc(0, -r * 1.2, r * 0.17, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    case 'cat':
      ctx.beginPath();
      ctx.moveTo(-r * 0.45, -r * 0.72);
      ctx.lineTo(-r * 0.58, -r * 1.12);
      ctx.lineTo(-r * 0.15, -r * 0.84);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(r * 0.45, -r * 0.72);
      ctx.lineTo(r * 0.58, -r * 1.12);
      ctx.lineTo(r * 0.15, -r * 0.84);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case 'bunny':
      ctx.beginPath();
      ctx.ellipse(-r * 0.25, -r * 1.05, r * 0.14, r * 0.32, -0.15, 0, Math.PI * 2);
      ctx.ellipse(r * 0.25, -r * 1.05, r * 0.14, r * 0.32, 0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    case 'horns':
      ctx.fillStyle = charDef.accentColor;
      ctx.beginPath();
      ctx.moveTo(-r * 0.45, -r * 0.7);
      ctx.lineTo(-r * 0.72, -r * 1.05);
      ctx.lineTo(-r * 0.22, -r * 0.84);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(r * 0.45, -r * 0.7);
      ctx.lineTo(r * 0.72, -r * 1.05);
      ctx.lineTo(r * 0.22, -r * 0.84);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case 'flame':
      ctx.fillStyle = charDef.accentColor;
      ctx.beginPath();
      ctx.moveTo(-r * 0.22, -r * 0.85);
      ctx.quadraticCurveTo(0, -r * 1.35, r * 0.22, -r * 0.85);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case 'leaf':
      ctx.fillStyle = '#4ade80';
      ctx.beginPath();
      ctx.ellipse(r * 0.12, -r * 1.02, r * 0.25, r * 0.14, -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    case 'crown':
      ctx.fillStyle = charDef.accentColor;
      ctx.beginPath();
      ctx.moveTo(-r * 0.3, -r * 0.84);
      ctx.lineTo(-r * 0.2, -r * 1.12);
      ctx.lineTo(0, -r * 0.94);
      ctx.lineTo(r * 0.2, -r * 1.12);
      ctx.lineTo(r * 0.3, -r * 0.84);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case 'fins':
      ctx.beginPath();
      ctx.moveTo(-r * 0.6, -r * 0.32);
      ctx.lineTo(-r * 0.9, -r * 0.52);
      ctx.lineTo(-r * 0.56, -r * 0.08);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(r * 0.6, -r * 0.32);
      ctx.lineTo(r * 0.9, -r * 0.52);
      ctx.lineTo(r * 0.56, -r * 0.08);
      ctx.closePath();
      ctx.fill();
      break;
    case 'star':
      ctx.fillStyle = charDef.accentColor;
      ctx.beginPath();
      ctx.arc(0, -r * 1.04, r * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    case 'visor':
      ctx.fillStyle = charDef.accentColor;
      ctx.fillRect(-r * 0.42, -r * 0.92, r * 0.84, r * 0.16);
      break;
  }
  ctx.restore();
}

function drawHatCosmetic(ctx: CanvasRenderingContext2D, hatId: string, r: number): void {
  if (hatId === 'hat_none') return;
  ctx.save();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = Math.max(1.2, r * 0.07);

  if (hatId === 'hat_crown') {
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(-r * 0.45, -r * 0.78);
    ctx.lineTo(-r * 0.35, -r * 1.22);
    ctx.lineTo(0, -r * 0.96);
    ctx.lineTo(r * 0.35, -r * 1.22);
    ctx.lineTo(r * 0.45, -r * 0.78);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (hatId === 'hat_cap') {
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(0, -r * 0.72, r * 0.52, Math.PI, 0);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(r * 0.15, -r * 0.82, r * 0.55, r * 0.14);
  } else if (hatId === 'hat_wizard') {
    ctx.fillStyle = '#7c3aed';
    ctx.beginPath();
    ctx.moveTo(-r * 0.65, -r * 0.72);
    ctx.lineTo(0, -r * 1.55);
    ctx.lineTo(r * 0.65, -r * 0.72);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (hatId === 'hat_beanie') {
    ctx.fillStyle = '#06b6d4';
    ctx.beginPath();
    ctx.arc(0, -r * 0.72, r * 0.54, Math.PI, 0);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f0f9ff';
    ctx.beginPath();
    ctx.arc(0, -r * 1.28, r * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}
