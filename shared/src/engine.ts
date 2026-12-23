/**
 * Authoritative Core Game Simulation Engine for IRIS BOMBER.
 * Runs identically on the browser (Single Player) and Node.js server (Multiplayer).
 */
import { BotController } from './ai.js';
import {
  GAME_CONSTANTS,
  POWERUP_DEFS,
  getCharacterById,
} from './constants.js';
import { generateArena } from './mapGenerator.js';
import {
  type BombState,
  type ExplosionCell,
  type GameEvent,
  type GameState,
  type MatchConfig,
  type MatchParticipantConfig,
  type MatchResult,
  type PlayerInput,
  type PlayerRanking,
  type PlayerState,
  type PowerUpType,
  type SuddenDeathWarning,
  type TeamId,
  TileType,
} from './types.js';

function buildSuddenDeathSpiral(
  cols: number,
  rows: number,
  tiles: TileType[][]
): Array<{ x: number; y: number }> {
  const result: Array<{ x: number; y: number }> = [];
  const centerX = Math.floor(cols / 2);
  const centerY = Math.floor(rows / 2);
  const coreMinX = centerX - 2;
  const coreMaxX = centerX + 2;
  const coreMinY = centerY - 2;
  const coreMaxY = centerY + 2;

  let left = 1;
  let right = cols - 2;
  let top = 1;
  let bottom = rows - 2;

  const pushCell = (x: number, y: number) => {
    if (x >= coreMinX && x <= coreMaxX && y >= coreMinY && y <= coreMaxY) return;
    if (tiles[y]?.[x] === TileType.WALL) return;
    result.push({ x, y });
  };

  while (left <= right && top <= bottom) {
    for (let x = left; x <= right; x++) pushCell(x, top);
    top++;
    for (let y = top; y <= bottom; y++) pushCell(right, y);
    right--;
    if (top <= bottom) {
      for (let x = right; x >= left; x--) pushCell(x, bottom);
      bottom--;
    }
    if (left <= right) {
      for (let y = bottom; y >= top; y--) pushCell(left, y);
      left++;
    }
  }
  return result;
}

let idCounter = 1;
function nextId(prefix: string): string {
  return `${prefix}_${idCounter++}`;
}

export class GameEngine {
  public state: GameState;
  private botController = new BotController();
  private inputs = new Map<string, PlayerInput>();
  private previousPlaceBomb = new Map<string, boolean>();
  private previousDetonate = new Map<string, boolean>();
  private suddenDeathSpiral: Array<{ x: number; y: number }> = [];
  private suddenDeathNextIdx = 0;
  private suddenDeathStartedEmitted = false;

  constructor(config: MatchConfig, participants: MatchParticipantConfig[]) {
    const arena = generateArena(config.mapId, participants.length, config.seed);

    const players: PlayerState[] = participants.map((p, index) => {
      const charDef = getCharacterById(p.characterId);
      const spawn = arena.spawnPoints[index % arena.spawnPoints.length];
      return {
        id: p.id,
        name: p.name,
        characterId: charDef.id,
        color: charDef.primaryColor,
        team: p.team,
        isBot: p.isBot,
        aiDifficulty: p.aiDifficulty ?? config.aiDifficulty,
        cosmetics: { ...p.cosmetics },
        avatarEquipped: p.avatarEquipped ? { ...p.avatarEquipped } : undefined,

        x: spawn.x + 0.5,
        y: spawn.y + 0.5,
        vx: 0,
        vy: 0,
        facing: 'down',
        isMoving: false,
        animTime: 0,
        placeBombAnimTimer: 0,
        defeatAnimTimer: 0,

        alive: true,
        hearts: config.enableHearts ? 2 : 1,
        invulnerableTimer: 0,
        shieldTimer: 0,
        maxFireTimer: 0,

        speed: GAME_CONSTANTS.BASE_PLAYER_SPEED,
        maxBombs: GAME_CONSTANTS.BASE_MAX_BOMBS,
        activeBombs: 0,
        fireRange: GAME_CONSTANTS.BASE_FIRE_RANGE,
        canKick: false,
        hasRemoteBomb: false,

        kills: 0,
        blocksDestroyed: 0,
        powerUpsCollected: 0,
        eliminatedAt: null,
      };
    });

    this.state = {
      status: 'playing',
      mapId: config.mapId,
      mode: config.mode,
      cols: arena.cols,
      rows: arena.rows,
      tiles: arena.tiles,
      players,
      bombs: [],
      explosions: [],
      powerUps: [],
      hazards: arena.hazards,
      suddenDeathActive: false,
      suddenDeathWarnings: [],
      elapsedSeconds: 0,
      remainingSeconds: config.matchDurationSeconds || GAME_CONSTANTS.DEFAULT_MATCH_SECONDS,
      friendlyFire: config.friendlyFire,
      enableHearts: config.enableHearts,
      result: null,
      events: [],
    };
    this.suddenDeathSpiral = buildSuddenDeathSpiral(arena.cols, arena.rows, arena.tiles);
  }

  public setPlayerInput(playerId: string, input: PlayerInput): void {
    this.inputs.set(playerId, input);
  }

  public setPaused(paused: boolean): void {
    if (this.state.status === 'finished') return;
    this.state.status = paused ? 'paused' : 'playing';
  }

  /**
   * Advances the entire game simulation by `dt` seconds.
   * Returns newly emitted events for sound effects and visual particles.
   */
  public step(rawDt: number): GameEvent[] {
    const dt = Math.min(rawDt, 0.05); // Clamp to prevent tunneling on tab switch
    this.state.events = [];

    if (this.state.status !== 'playing') {
      return this.state.events;
    }

    this.state.elapsedSeconds += dt;
    this.state.remainingSeconds = Math.max(0, this.state.remainingSeconds - dt);

    // 1. Update players (AI + human inputs + movement + timers)
    for (const player of this.state.players) {
      if (!player.alive) {
        if (player.defeatAnimTimer > 0) {
          player.defeatAnimTimer = Math.max(0, player.defeatAnimTimer - dt);
        }
        continue;
      }

      if (player.invulnerableTimer > 0) {
        player.invulnerableTimer = Math.max(0, player.invulnerableTimer - dt);
      }
      if (player.shieldTimer > 0) {
        player.shieldTimer = Math.max(0, player.shieldTimer - dt);
      }
      if (player.maxFireTimer > 0) {
        player.maxFireTimer = Math.max(0, player.maxFireTimer - dt);
      }
      if (player.placeBombAnimTimer > 0) {
        player.placeBombAnimTimer = Math.max(0, player.placeBombAnimTimer - dt);
      }

      const input = player.isBot
        ? this.botController.computeInput(this.state, player, dt)
        : this.inputs.get(player.id) ?? {
            up: false,
            down: false,
            left: false,
            right: false,
            placeBomb: false,
            detonateRemote: false,
          };

      this.updatePlayerMovement(player, input, dt);

      // Edge-triggered bomb placement
      const prevPlace = this.previousPlaceBomb.get(player.id) ?? false;
      if (input.placeBomb && !prevPlace) {
        this.tryPlaceBomb(player);
      }
      this.previousPlaceBomb.set(player.id, input.placeBomb);

      // Edge-triggered remote bomb detonation
      const prevDet = this.previousDetonate.get(player.id) ?? false;
      if (input.detonateRemote && !prevDet && player.hasRemoteBomb) {
        this.detonateRemoteBombs(player.id);
      }
      this.previousDetonate.set(player.id, input.detonateRemote);
    }

    // 2. Update sliding bombs & bomb countdowns
    this.updateBombs(dt);

    // 3. Update active explosions & apply explosion damage
    this.updateExplosions(dt);

    // 4. Update Volcano lava hazards & Sudden Death closing walls
    this.updateHazards(dt);
    this.updateSuddenDeath();

    // 5. Check power-up pickups
    this.checkPowerUpPickups();

    // 6. Check victory / draw conditions
    this.checkMatchEnd();

    return this.state.events;
  }

  private updatePlayerMovement(player: PlayerState, input: PlayerInput, dt: number): void {
    let dx = 0;
    let dy = 0;
    if (input.left) dx -= 1;
    if (input.right) dx += 1;
    if (input.up) dy -= 1;
    if (input.down) dy += 1;

    // Normalize diagonal input
    if (dx !== 0 && dy !== 0) {
      const inv = 1 / Math.SQRT2;
      dx *= inv;
      dy *= inv;
    }

    if (Math.abs(dx) > Math.abs(dy)) {
      player.facing = dx > 0 ? 'right' : 'left';
    } else if (dy !== 0) {
      player.facing = dy > 0 ? 'down' : 'up';
    }

    const currentTileX = Math.floor(player.x);
    const currentTileY = Math.floor(player.y);
    const onIce =
      currentTileY >= 0 &&
      currentTileY < this.state.rows &&
      currentTileX >= 0 &&
      currentTileX < this.state.cols &&
      this.state.tiles[currentTileY][currentTileX] === TileType.ICE;

    const targetVx = dx * player.speed;
    const targetVy = dy * player.speed;

    if (onIce) {
      // Slippery glacier momentum
      const blend = Math.min(1, dt * 4.5);
      player.vx += (targetVx - player.vx) * blend;
      player.vy += (targetVy - player.vy) * blend;
    } else {
      player.vx = targetVx;
      player.vy = targetVy;
    }

    const moving = Math.hypot(player.vx, player.vy) > 0.15;
    player.isMoving = moving;
    if (moving) {
      player.animTime += dt * (player.speed / GAME_CONSTANTS.BASE_PLAYER_SPEED) * 8;
    } else {
      player.animTime += dt * 2.5;
    }

    // Move along X with smart Bomberman lane-seeking corner assist
    if (Math.abs(player.vx) > 0.001) {
      const nextX = player.x + player.vx * dt;
      if (!this.collidesAt(player, nextX, player.y, Math.sign(player.vx), 0)) {
        player.x = nextX;
      } else {
        // Find the closest open horizontal lane within CORNER_ASSIST and slide smoothly into it
        const baseTileY = Math.floor(player.y);
        const candidates = [baseTileY, baseTileY - 1, baseTileY + 1]
          .map((ty) => ty + 0.5)
          .filter((cy) => Math.abs(cy - player.y) <= GAME_CONSTANTS.CORNER_ASSIST)
          .sort((a, b) => Math.abs(a - player.y) - Math.abs(b - player.y));

        for (const targetY of candidates) {
          if (!this.collidesAt(player, nextX, targetY, 0, 0)) {
            const diff = targetY - player.y;
            const step = Math.sign(diff) * Math.min(Math.abs(diff), player.speed * dt * 1.05);
            const nudgedY = player.y + step;
            if (!this.collidesAt(player, player.x, nudgedY, 0, 0)) {
              player.y = nudgedY;
            }
            break;
          }
        }
        player.vx = 0;
      }
    }

    // Move along Y with smart Bomberman lane-seeking corner assist
    if (Math.abs(player.vy) > 0.001) {
      const nextY = player.y + player.vy * dt;
      if (!this.collidesAt(player, player.x, nextY, 0, Math.sign(player.vy))) {
        player.y = nextY;
      } else {
        // Find the closest open vertical lane within CORNER_ASSIST and slide smoothly into it
        const baseTileX = Math.floor(player.x);
        const candidates = [baseTileX, baseTileX - 1, baseTileX + 1]
          .map((tx) => tx + 0.5)
          .filter((cx) => Math.abs(cx - player.x) <= GAME_CONSTANTS.CORNER_ASSIST)
          .sort((a, b) => Math.abs(a - player.x) - Math.abs(b - player.x));

        for (const targetX of candidates) {
          if (!this.collidesAt(player, targetX, nextY, 0, 0)) {
            const diff = targetX - player.x;
            const step = Math.sign(diff) * Math.min(Math.abs(diff), player.speed * dt * 1.05);
            const nudgedX = player.x + step;
            if (!this.collidesAt(player, nudgedX, player.y, 0, 0)) {
              player.x = nudgedX;
            }
            break;
          }
        }
        player.vy = 0;
      }
    }

    // Update bomb pass-through lists: once player leaves bomb tile, bomb becomes solid to them
    for (const bomb of this.state.bombs) {
      if (bomb.passThroughPlayerIds.includes(player.id)) {
        const r = GAME_CONSTANTS.PLAYER_RADIUS;
        const overlapsBomb =
          player.x + r > bomb.gridX &&
          player.x - r < bomb.gridX + 1 &&
          player.y + r > bomb.gridY &&
          player.y - r < bomb.gridY + 1;
        if (!overlapsBomb) {
          bomb.passThroughPlayerIds = bomb.passThroughPlayerIds.filter((id) => id !== player.id);
        }
      }
    }
  }

  private collidesAt(
    player: PlayerState,
    x: number,
    y: number,
    pushDx: number,
    pushDy: number
  ): boolean {
    const r = GAME_CONSTANTS.PLAYER_RADIUS;
    const minTileX = Math.floor(x - r);
    const maxTileX = Math.floor(x + r);
    const minTileY = Math.floor(y - r);
    const maxTileY = Math.floor(y + r);

    for (let ty = minTileY; ty <= maxTileY; ty++) {
      for (let tx = minTileX; tx <= maxTileX; tx++) {
        if (tx < 0 || ty < 0 || tx >= this.state.cols || ty >= this.state.rows) {
          return true;
        }
        const tile = this.state.tiles[ty][tx];
        if (tile === TileType.WALL || tile === TileType.BLOCK) {
          return true;
        }

        const bomb = this.state.bombs.find((b) => b.gridX === tx && b.gridY === ty);
        if (bomb && !bomb.passThroughPlayerIds.includes(player.id)) {
          // If player has Bomb Kick and is actively pushing into the bomb, kick it!
          if (player.canKick && (pushDx !== 0 || pushDy !== 0)) {
            this.tryKickBomb(bomb, pushDx, pushDy);
          }
          return true;
        }
      }
    }

    return false;
  }

  private tryKickBomb(bomb: BombState, dx: number, dy: number): void {
    if (bomb.slideDx !== 0 || bomb.slideDy !== 0) return;
    const nextX = bomb.gridX + dx;
    const nextY = bomb.gridY + dy;
    if (!this.isBombTileFree(nextX, nextY, bomb.id)) return;

    bomb.slideDx = dx;
    bomb.slideDy = dy;
    this.state.events.push({ type: 'bomb_kick', x: bomb.gridX, y: bomb.gridY });
  }

  private isBombTileFree(gx: number, gy: number, ignoreBombId?: string): boolean {
    if (gx < 0 || gy < 0 || gx >= this.state.cols || gy >= this.state.rows) return false;
    const tile = this.state.tiles[gy][gx];
    if (tile === TileType.WALL || tile === TileType.BLOCK) return false;
    if (this.state.bombs.some((b) => b.id !== ignoreBombId && b.gridX === gx && b.gridY === gy)) {
      return false;
    }
    // Stop before colliding with any living player
    for (const p of this.state.players) {
      if (p.alive && Math.floor(p.x) === gx && Math.floor(p.y) === gy) {
        return false;
      }
    }
    return true;
  }

  public tryPlaceBomb(player: PlayerState): boolean {
    if (!player.alive) return false;
    if (player.activeBombs >= player.maxBombs) return false;

    const gx = Math.floor(player.x);
    const gy = Math.floor(player.y);

    if (gx < 0 || gy < 0 || gx >= this.state.cols || gy >= this.state.rows) return false;
    const tile = this.state.tiles[gy][gx];
    if (tile === TileType.WALL || tile === TileType.BLOCK) return false;
    if (this.state.bombs.some((b) => b.gridX === gx && b.gridY === gy)) return false;

    // Collect any players currently overlapping this cell so they aren't trapped inside
    const r = GAME_CONSTANTS.PLAYER_RADIUS;
    const passThroughPlayerIds = this.state.players
      .filter(
        (p) =>
          p.alive &&
          p.x + r > gx &&
          p.x - r < gx + 1 &&
          p.y + r > gy &&
          p.y - r < gy + 1
      )
      .map((p) => p.id);

    const range =
      player.maxFireTimer > 0 ? GAME_CONSTANTS.TEMP_MAX_FIRE_RANGE : player.fireRange;

    const bomb: BombState = {
      id: nextId('bomb'),
      ownerId: player.id,
      ownerTeam: player.team,
      gridX: gx,
      gridY: gy,
      x: gx + 0.5,
      y: gy + 0.5,
      slideDx: 0,
      slideDy: 0,
      timer: player.hasRemoteBomb ? 8.0 : GAME_CONSTANTS.DEFAULT_BOMB_TIMER,
      maxTimer: player.hasRemoteBomb ? 8.0 : GAME_CONSTANTS.DEFAULT_BOMB_TIMER,
      range,
      isRemote: player.hasRemoteBomb,
      skin: player.cosmetics.bombSkin,
      explosionSkin: player.cosmetics.explosionSkin,
      passThroughPlayerIds,
    };

    this.state.bombs.push(bomb);
    player.activeBombs += 1;
    player.placeBombAnimTimer = 0.22;

    this.state.events.push({
      type: 'bomb_place',
      x: gx,
      y: gy,
      playerId: player.id,
    });

    return true;
  }

  private detonateRemoteBombs(ownerId: string): void {
    const toDetonate = this.state.bombs.filter((b) => b.ownerId === ownerId && b.isRemote);
    for (const bomb of toDetonate) {
      this.detonateBomb(bomb);
    }
  }

  private updateBombs(dt: number): void {
    // Slide kicked bombs
    for (const bomb of this.state.bombs) {
      if (bomb.slideDx !== 0 || bomb.slideDy !== 0) {
        const nextX = bomb.x + bomb.slideDx * GAME_CONSTANTS.BOMB_KICK_SPEED * dt;
        const nextY = bomb.y + bomb.slideDy * GAME_CONSTANTS.BOMB_KICK_SPEED * dt;
        const aheadTileX = Math.floor(nextX + bomb.slideDx * 0.45);
        const aheadTileY = Math.floor(nextY + bomb.slideDy * 0.45);

        if (
          (aheadTileX !== bomb.gridX || aheadTileY !== bomb.gridY) &&
          !this.isBombTileFree(aheadTileX, aheadTileY, bomb.id)
        ) {
          // Stop cleanly on current tile center
          bomb.x = bomb.gridX + 0.5;
          bomb.y = bomb.gridY + 0.5;
          bomb.slideDx = 0;
          bomb.slideDy = 0;
        } else {
          bomb.x = nextX;
          bomb.y = nextY;
          bomb.gridX = Math.floor(bomb.x);
          bomb.gridY = Math.floor(bomb.y);
          // Kicked bombs clear pass-through list once moving
          bomb.passThroughPlayerIds = [];
        }
      }
    }

    // Countdown bombs
    const expired: BombState[] = [];
    for (const bomb of this.state.bombs) {
      bomb.timer -= dt;
      if (bomb.timer <= 0) {
        expired.push(bomb);
      }
    }

    for (const bomb of expired) {
      // Bomb may have already been chain-detonated earlier in this loop
      if (this.state.bombs.some((b) => b.id === bomb.id)) {
        this.detonateBomb(bomb);
      }
    }
  }

  private detonateBomb(bomb: BombState): void {
    // Remove from active bombs
    const idx = this.state.bombs.findIndex((b) => b.id === bomb.id);
    if (idx === -1) return;
    this.state.bombs.splice(idx, 1);

    const owner = this.state.players.find((p) => p.id === bomb.ownerId);
    if (owner) {
      owner.activeBombs = Math.max(0, owner.activeBombs - 1);
    }

    const cells: ExplosionCell[] = [{ x: bomb.gridX, y: bomb.gridY, kind: 'center' }];
    const chainBombs: BombState[] = [];

    const arms: Array<{
      dx: number;
      dy: number;
      midKind: 'horizontal' | 'vertical';
      endKind: 'end_up' | 'end_down' | 'end_left' | 'end_right';
    }> = [
      { dx: 0, dy: -1, midKind: 'vertical', endKind: 'end_up' },
      { dx: 0, dy: 1, midKind: 'vertical', endKind: 'end_down' },
      { dx: -1, dy: 0, midKind: 'horizontal', endKind: 'end_left' },
      { dx: 1, dy: 0, midKind: 'horizontal', endKind: 'end_right' },
    ];

    for (const arm of arms) {
      for (let dist = 1; dist <= bomb.range; dist++) {
        const tx = bomb.gridX + arm.dx * dist;
        const ty = bomb.gridY + arm.dy * dist;
        if (tx < 0 || ty < 0 || tx >= this.state.cols || ty >= this.state.rows) break;

        const tile = this.state.tiles[ty][tx];
        if (tile === TileType.WALL) break;

        const isEnd = dist === bomb.range || tile === TileType.BLOCK;
        cells.push({ x: tx, y: ty, kind: isEnd ? arm.endKind : arm.midKind });

        // Destroy any power-up sitting in the blast lane
        this.state.powerUps = this.state.powerUps.filter(
          (p) => !(p.gridX === tx && p.gridY === ty)
        );

        // Trigger chain reaction if another bomb is in the blast
        const otherBomb = this.state.bombs.find((b) => b.gridX === tx && b.gridY === ty);
        if (otherBomb) {
          chainBombs.push(otherBomb);
        }

        // Destroy destructible block and stop this flame arm
        if (tile === TileType.BLOCK) {
          this.state.tiles[ty][tx] = TileType.EMPTY;
          if (owner) owner.blocksDestroyed += 1;
          this.state.events.push({ type: 'block_destroy', x: tx, y: ty });
          this.maybeSpawnPowerUp(tx, ty);
          break;
        }
      }
    }

    this.state.explosions.push({
      id: nextId('exp'),
      ownerId: bomb.ownerId,
      ownerTeam: bomb.ownerTeam,
      cells,
      timer: GAME_CONSTANTS.EXPLOSION_DURATION,
      maxTimer: GAME_CONSTANTS.EXPLOSION_DURATION,
      skin: bomb.explosionSkin,
    });

    this.state.events.push({
      type: 'explosion',
      x: bomb.gridX,
      y: bomb.gridY,
      playerId: bomb.ownerId,
      skin: bomb.explosionSkin,
    });

    // Apply immediate damage on the detonation tick
    this.applyDamageFromCells(cells, bomb.ownerId, bomb.ownerTeam);

    // Resolve chain-reaction bombs
    for (const cb of chainBombs) {
      this.detonateBomb(cb);
    }
  }

  private maybeSpawnPowerUp(gx: number, gy: number): void {
    if (Math.random() > GAME_CONSTANTS.POWERUP_DROP_CHANCE) return;

    const types = Object.keys(POWERUP_DEFS) as PowerUpType[];
    const eligible = types.filter((t) => t !== 'heart' || this.state.enableHearts);
    const totalWeight = eligible.reduce((sum, t) => sum + POWERUP_DEFS[t].weight, 0);
    let roll = Math.random() * totalWeight;
    let chosen: PowerUpType = 'bomb_up';

    for (const t of eligible) {
      roll -= POWERUP_DEFS[t].weight;
      if (roll <= 0) {
        chosen = t;
        break;
      }
    }

    this.state.powerUps.push({
      id: nextId('item'),
      gridX: gx,
      gridY: gy,
      type: chosen,
      spawnTime: this.state.elapsedSeconds,
    });
  }

  private updateExplosions(dt: number): void {
    for (let i = this.state.explosions.length - 1; i >= 0; i--) {
      const exp = this.state.explosions[i];
      exp.timer -= dt;
      if (exp.timer > 0.08) {
        this.applyDamageFromCells(exp.cells, exp.ownerId, exp.ownerTeam);
      }
      if (exp.timer <= 0) {
        this.state.explosions.splice(i, 1);
      }
    }
  }

  private updateHazards(dt: number): void {
    for (const h of this.state.hazards) {
      h.timer -= dt;
      if (h.timer <= 0) {
        if (h.phase === 'idle') {
          h.phase = 'warning';
          h.timer = 1.6;
        } else if (h.phase === 'warning') {
          h.phase = 'active';
          h.timer = 1.25;
          this.state.events.push({ type: 'explosion', x: h.gridX, y: h.gridY, skin: 'exp_plasma' });
        } else {
          h.phase = 'idle';
          h.timer = 6.5;
        }
      }

      if (h.phase === 'active') {
        this.applyDamageFromCells(
          [{ x: h.gridX, y: h.gridY, kind: 'center' }],
          'hazard_lava',
          'none'
        );
      }
    }
  }

  private applyDamageFromCells(
    cells: ExplosionCell[],
    attackerId: string,
    attackerTeam: TeamId
  ): void {
    const cellSet = new Set(cells.map((c) => `${c.x},${c.y}`));

    for (const player of this.state.players) {
      if (!player.alive) continue;
      if (player.invulnerableTimer > 0) continue;

      const px = Math.floor(player.x);
      const py = Math.floor(player.y);
      if (!cellSet.has(`${px},${py}`)) continue;

      // Team friendly-fire check (self-damage is always possible unless shielded)
      const isTeammate =
        attackerId !== player.id &&
        attackerTeam !== 'none' &&
        attackerTeam === player.team;
      if (isTeammate && !this.state.friendlyFire) {
        continue;
      }

      // Shield absorbs hit
      if (player.shieldTimer > 0) {
        player.shieldTimer = 0;
        player.invulnerableTimer = GAME_CONSTANTS.HIT_INVULNERABLE_DURATION;
        this.state.events.push({
          type: 'player_hit',
          x: px,
          y: py,
          playerId: player.id,
        });
        continue;
      }

      player.hearts -= 1;
      if (player.hearts > 0) {
        player.invulnerableTimer = GAME_CONSTANTS.HIT_INVULNERABLE_DURATION;
        this.state.events.push({
          type: 'player_hit',
          x: px,
          y: py,
          playerId: player.id,
        });
      } else {
        player.alive = false;
        player.defeatAnimTimer = 1.0;
        player.eliminatedAt = this.state.elapsedSeconds;

        // Award kill credit to attacker (if not self or hazard)
        if (attackerId !== player.id && attackerId !== 'hazard_lava') {
          const attacker = this.state.players.find((p) => p.id === attackerId);
          if (attacker) attacker.kills += 1;
        }

        this.state.events.push({
          type: 'player_defeat',
          x: px,
          y: py,
          playerId: player.id,
        });
      }
    }
  }

  private updateSuddenDeath(): void {
    const rem = this.state.remainingSeconds;
    const warnStart = GAME_CONSTANTS.SUDDEN_DEATH_WARNING_SECONDS;
    const dropStart = GAME_CONSTANTS.SUDDEN_DEATH_START_SECONDS;

    if (rem > warnStart || this.suddenDeathSpiral.length === 0) {
      return;
    }

    if (!this.suddenDeathStartedEmitted) {
      this.suddenDeathStartedEmitted = true;
      this.state.suddenDeathActive = true;
      this.state.events.push({ type: 'sudden_death_start' });
    }

    // Spread all spiral drops evenly from dropStart (35s) down to 7s remaining
    const dropWindow = Math.max(10, dropStart - 7);
    const interval = dropWindow / this.suddenDeathSpiral.length;
    const elapsedSinceDropStart = dropStart - rem;

    // Drop any tiles whose scheduled impact time has arrived
    while (this.suddenDeathNextIdx < this.suddenDeathSpiral.length) {
      const scheduledAt = this.suddenDeathNextIdx * interval;
      if (elapsedSinceDropStart < scheduledAt) break;

      const cell = this.suddenDeathSpiral[this.suddenDeathNextIdx++];
      this.slamSuddenDeathWall(cell.x, cell.y);
    }

    // Telegraph upcoming tiles (~1.4s lookahead) so players & AI bots see the red warning shadow
    const lookaheadSeconds = 1.4;
    const warnings: SuddenDeathWarning[] = [];
    for (let idx = this.suddenDeathNextIdx; idx < this.suddenDeathSpiral.length; idx++) {
      const scheduledAt = idx * interval;
      const timeUntilDrop = scheduledAt - elapsedSinceDropStart;
      if (timeUntilDrop > lookaheadSeconds) break;
      const c = this.suddenDeathSpiral[idx];
      warnings.push({
        gridX: c.x,
        gridY: c.y,
        progress: Math.max(0, Math.min(1, 1 - timeUntilDrop / lookaheadSeconds)),
      });
    }
    this.state.suddenDeathWarnings = warnings;
  }

  private slamSuddenDeathWall(gx: number, gy: number): void {
    if (this.state.tiles[gy]?.[gx] === TileType.WALL) return;
    this.state.tiles[gy][gx] = TileType.WALL;

    // Remove power-ups & lava vents on crushed cell
    this.state.powerUps = this.state.powerUps.filter((p) => !(p.gridX === gx && p.gridY === gy));
    this.state.hazards = this.state.hazards.filter((h) => !(h.gridX === gx && h.gridY === gy));

    // Crush any bomb on this cell and refund owner's active bomb slot cleanly
    for (let i = this.state.bombs.length - 1; i >= 0; i--) {
      const b = this.state.bombs[i];
      if (b.gridX === gx && b.gridY === gy) {
        const owner = this.state.players.find((p) => p.id === b.ownerId);
        if (owner) owner.activeBombs = Math.max(0, owner.activeBombs - 1);
        this.state.bombs.splice(i, 1);
      }
    }

    this.state.events.push({ type: 'sudden_death_drop', x: gx, y: gy });

    // Crush any player caught on the falling steel block
    for (const player of this.state.players) {
      if (!player.alive) continue;
      if (Math.floor(player.x) === gx && Math.floor(player.y) === gy) {
        player.hearts = 0;
        player.alive = false;
        player.defeatAnimTimer = 1.0;
        player.eliminatedAt = this.state.elapsedSeconds;
        this.state.events.push({
          type: 'player_defeat',
          x: gx,
          y: gy,
          playerId: player.id,
        });
      }
    }
  }

  private checkPowerUpPickups(): void {
    for (let i = this.state.powerUps.length - 1; i >= 0; i--) {
      const item = this.state.powerUps[i];
      const collector = this.state.players.find(
        (p) => p.alive && Math.floor(p.x) === item.gridX && Math.floor(p.y) === item.gridY
      );
      if (!collector) continue;

      this.applyPowerUp(collector, item.type);
      collector.powerUpsCollected += 1;
      this.state.powerUps.splice(i, 1);

      this.state.events.push({
        type: 'powerup_pickup',
        x: item.gridX,
        y: item.gridY,
        playerId: collector.id,
        powerUpType: item.type,
      });
    }
  }

  private applyPowerUp(player: PlayerState, type: PowerUpType): void {
    switch (type) {
      case 'speed_boots':
        player.speed = Math.min(
          GAME_CONSTANTS.MAX_PLAYER_SPEED,
          player.speed + GAME_CONSTANTS.SPEED_PER_BOOT
        );
        break;
      case 'bomb_up':
        player.maxBombs = Math.min(GAME_CONSTANTS.MAX_BOMBS_CAP, player.maxBombs + 1);
        break;
      case 'fire_up':
        player.fireRange = Math.min(GAME_CONSTANTS.MAX_FIRE_RANGE_CAP, player.fireRange + 1);
        break;
      case 'bomb_kick':
        player.canKick = true;
        break;
      case 'shield':
        player.shieldTimer = GAME_CONSTANTS.SHIELD_DURATION;
        break;
      case 'remote_bomb':
        player.hasRemoteBomb = true;
        break;
      case 'max_fire':
        player.maxFireTimer = GAME_CONSTANTS.TEMP_MAX_FIRE_DURATION;
        break;
      case 'heart':
        player.hearts = Math.min(3, player.hearts + 1);
        break;
    }
  }

  private checkMatchEnd(): void {
    const alivePlayers = this.state.players.filter((p) => p.alive);
    const isTeamMode =
      this.state.mode === 'team_2v2' ||
      this.state.mode === 'team_2x4' ||
      this.state.mode === 'team_4v4';

    if (isTeamMode) {
      const aliveTeams = Array.from(
        new Set(alivePlayers.map((p) => p.team).filter((t) => t !== 'none'))
      );

      if (aliveTeams.length <= 1 || this.state.remainingSeconds <= 0) {
        let winningTeam: TeamId = 'none';
        let isDraw = false;

        if (aliveTeams.length === 1) {
          winningTeam = aliveTeams[0];
        } else if (aliveTeams.length === 0) {
          isDraw = true;
        } else {
          // Timer expired with multiple teams alive: rank by alive count, then team kills
          const teamStats = aliveTeams.map((t) => ({
            team: t,
            alive: alivePlayers.filter((p) => p.team === t).length,
            kills: this.state.players
              .filter((p) => p.team === t)
              .reduce((s, p) => s + p.kills, 0),
          }));
          teamStats.sort((a, b) => b.alive - a.alive || b.kills - a.kills);
          if (
            teamStats[0].alive === teamStats[1].alive &&
            teamStats[0].kills === teamStats[1].kills
          ) {
            isDraw = true;
          } else {
            winningTeam = teamStats[0].team;
          }
        }

        this.finishMatch(null, null, winningTeam, isDraw);
      }
    } else {
      if (alivePlayers.length <= 1 || this.state.remainingSeconds <= 0) {
        if (alivePlayers.length === 1) {
          const winner = alivePlayers[0];
          this.finishMatch(winner.id, winner.name, 'none', false);
        } else if (alivePlayers.length === 0) {
          this.finishMatch(null, null, 'none', true);
        } else {
          // Timer expired with multiple survivors: rank by kills then blocks
          const sorted = [...alivePlayers].sort(
            (a, b) => b.kills - a.kills || b.blocksDestroyed - a.blocksDestroyed
          );
          const top = sorted[0];
          const second = sorted[1];
          const isDraw =
            top.kills === second.kills && top.blocksDestroyed === second.blocksDestroyed;
          this.finishMatch(isDraw ? null : top.id, isDraw ? null : top.name, 'none', isDraw);
        }
      }
    }
  }

  private finishMatch(
    winnerId: string | null,
    winnerName: string | null,
    winningTeam: TeamId,
    isDraw: boolean
  ): void {
    this.state.status = 'finished';

    const rankings: PlayerRanking[] = [...this.state.players]
      .sort((a, b) => {
        if (winningTeam !== 'none') {
          const aWin = a.team === winningTeam ? 1 : 0;
          const bWin = b.team === winningTeam ? 1 : 0;
          if (aWin !== bWin) return bWin - aWin;
        }
        if (a.alive !== b.alive) return a.alive ? -1 : 1;
        const aTime = a.eliminatedAt ?? this.state.elapsedSeconds;
        const bTime = b.eliminatedAt ?? this.state.elapsedSeconds;
        if (aTime !== bTime) return bTime - aTime;
        if (a.kills !== b.kills) return b.kills - a.kills;
        return b.blocksDestroyed - a.blocksDestroyed;
      })
      .map((p, i) => ({
        rank: i + 1,
        playerId: p.id,
        name: p.name,
        characterId: p.characterId,
        cosmetics: { ...p.cosmetics },
        avatarEquipped: p.avatarEquipped ? { ...p.avatarEquipped } : undefined,
        color: p.color,
        team: p.team,
        isBot: p.isBot,
        alive: p.alive,
        kills: p.kills,
        blocksDestroyed: p.blocksDestroyed,
        powerUpsCollected: p.powerUpsCollected,
        survivedSeconds: Math.round(p.eliminatedAt ?? this.state.elapsedSeconds),
      }));

    const result: MatchResult = {
      winnerId,
      winnerName,
      winningTeam,
      isDraw,
      durationSeconds: Math.round(this.state.elapsedSeconds),
      rankings,
    };

    this.state.result = result;
    this.state.events.push({ type: 'match_end' });
  }
}
