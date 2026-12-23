/**
 * AI Bot Controller for IRIS BOMBER.
 * Supports Easy, Normal, and Hard difficulties.
 * Uses grid-based danger prediction, BFS pathfinding to safety/power-ups/targets,
 * and smart bomb placement with guaranteed escape-route verification.
 */
import {
  type AIDifficulty,
  type Direction,
  type GameState,
  type PlayerInput,
  type PlayerState,
  TileType,
} from './types.js';

interface GridPos {
  x: number;
  y: number;
}

interface BotMemory {
  decisionCooldown: number;
  currentDir: Direction | null;
  targetTile: GridPos | null;
}

const DIRS: Array<{ dir: Direction; dx: number; dy: number }> = [
  { dir: 'up', dx: 0, dy: -1 },
  { dir: 'down', dx: 0, dy: 1 },
  { dir: 'left', dx: -1, dy: 0 },
  { dir: 'right', dx: 1, dy: 0 },
];

export class BotController {
  private memory = new Map<string, BotMemory>();

  public reset(): void {
    this.memory.clear();
  }

  public computeInput(state: GameState, bot: PlayerState, dt: number): PlayerInput {
    const emptyInput: PlayerInput = {
      up: false,
      down: false,
      left: false,
      right: false,
      placeBomb: false,
      detonateRemote: false,
    };

    if (!bot.alive || state.status !== 'playing') return emptyInput;

    const difficulty: AIDifficulty = bot.aiDifficulty ?? 'normal';
    let mem = this.memory.get(bot.id);
    if (!mem) {
      mem = { decisionCooldown: 0, currentDir: null, targetTile: null };
      this.memory.set(bot.id, mem);
    }

    mem.decisionCooldown -= dt;

    const gx = Math.floor(bot.x);
    const gy = Math.floor(bot.y);

    // Build danger maps:
    // - dangerMap: active explosions + predicted bomb blast lanes + warning/active lava
    // - activeFire: tiles that kill IMMEDIATELY if stepped on (never path through these!)
    const activeFire = this.buildActiveFireMap(state);
    const dangerMap = this.buildDangerMap(state, activeFire);
    const inDanger = dangerMap.has(`${gx},${gy}`);

    // If bot has remote bombs placed and an enemy is in their blast line (and bot is safe), detonate!
    if (bot.hasRemoteBomb && !inDanger) {
      const myRemoteBombs = state.bombs.filter((b) => b.ownerId === bot.id && b.isRemote);
      if (myRemoteBombs.length > 0 && this.wouldRemoteHitEnemy(state, bot, myRemoteBombs)) {
        emptyInput.detonateRemote = true;
      }
    }

    const decisionInterval =
      difficulty === 'hard' ? 0.08 : difficulty === 'normal' ? 0.18 : 0.35;

    if (inDanger || mem.decisionCooldown <= 0 || !mem.currentDir) {
      mem.decisionCooldown = decisionInterval;

      if (inDanger) {
        // Priority 1: Escape to nearest safe tile without stepping into active fire
        const escapeStep = this.findStepToGoal(
          state,
          gx,
          gy,
          (x, y) => !dangerMap.has(`${x},${y}`),
          activeFire,
          12
        );
        mem.currentDir = escapeStep;
      } else {
        // Priority 2: Should we drop a bomb right here?
        const shouldBomb = this.shouldPlaceBomb(
          state,
          bot,
          gx,
          gy,
          dangerMap,
          activeFire,
          difficulty
        );
        if (shouldBomb) {
          emptyInput.placeBomb = true;
          // Immediately start moving away next tick
          mem.decisionCooldown = 0.02;
        }

        // Priority 3: Seek nearby power-up
        const powerUpStep =
          difficulty !== 'easy' || Math.random() < 0.5
            ? this.findStepToGoal(
                state,
                gx,
                gy,
                (x, y) => state.powerUps.some((p) => p.gridX === x && p.gridY === y),
                dangerMap,
                difficulty === 'hard' ? 10 : 6
              )
            : null;

        if (powerUpStep) {
          mem.currentDir = powerUpStep;
        } else {
          // Priority 4: Move toward nearest enemy or destructible block
          const huntStep = this.findStepToGoal(
            state,
            gx,
            gy,
            (x, y) => this.isGoodBombSpot(state, bot, x, y),
            dangerMap,
            difficulty === 'hard' ? 14 : 9
          );

          if (huntStep) {
            mem.currentDir = huntStep;
          } else {
            // Fallback: pick a safe walkable neighbor
            const safeDirs = DIRS.filter((d) => {
              const nx = gx + d.dx;
              const ny = gy + d.dy;
              return this.isWalkable(state, nx, ny) && !dangerMap.has(`${nx},${ny}`);
            });
            if (safeDirs.length > 0) {
              mem.currentDir = safeDirs[Math.floor(Math.random() * safeDirs.length)].dir;
            } else {
              mem.currentDir = null;
            }
          }
        }
      }
    }

    // Translate direction with tile-center alignment so bots never snag on pillar corners
    if (mem.currentDir) {
      const nextX = gx + (mem.currentDir === 'right' ? 1 : mem.currentDir === 'left' ? -1 : 0);
      const nextY = gy + (mem.currentDir === 'down' ? 1 : mem.currentDir === 'up' ? -1 : 0);

      // Avoid walking into danger if currently safe
      if (!inDanger && dangerMap.has(`${nextX},${nextY}`)) {
        mem.currentDir = null;
      } else {
        const centerX = gx + 0.5;
        const centerY = gy + 0.5;
        const alignThreshold = 0.14;

        if (mem.currentDir === 'up' || mem.currentDir === 'down') {
          if (bot.x < centerX - alignThreshold) {
            emptyInput.right = true;
          } else if (bot.x > centerX + alignThreshold) {
            emptyInput.left = true;
          } else {
            emptyInput[mem.currentDir] = true;
          }
        } else {
          if (bot.y < centerY - alignThreshold) {
            emptyInput.down = true;
          } else if (bot.y > centerY + alignThreshold) {
            emptyInput.up = true;
          } else {
            emptyInput[mem.currentDir] = true;
          }
        }
      }
    }

    return emptyInput;
  }

  private buildActiveFireMap(state: GameState): Set<string> {
    const fire = new Set<string>();
    for (const exp of state.explosions) {
      for (const cell of exp.cells) {
        fire.add(`${cell.x},${cell.y}`);
      }
    }
    for (const h of state.hazards) {
      if (h.phase === 'active') {
        fire.add(`${h.gridX},${h.gridY}`);
      }
    }
    return fire;
  }

  private buildDangerMap(state: GameState, activeFire: Set<string>): Set<string> {
    const danger = new Set<string>(activeFire);

    // Warning lava hazards & Sudden Death falling-wall warnings
    for (const h of state.hazards) {
      if (h.phase === 'warning') {
        danger.add(`${h.gridX},${h.gridY}`);
      }
    }
    if (state.suddenDeathWarnings) {
      for (const w of state.suddenDeathWarnings) {
        danger.add(`${w.gridX},${w.gridY}`);
      }
    }

    // Predicted bomb blast lanes
    for (const bomb of state.bombs) {
      this.markBlastZone(state, bomb.gridX, bomb.gridY, bomb.range, danger);
    }

    return danger;
  }

  private markBlastZone(
    state: GameState,
    bx: number,
    by: number,
    range: number,
    danger: Set<string>
  ): void {
    danger.add(`${bx},${by}`);
    for (const { dx, dy } of DIRS) {
      for (let i = 1; i <= range; i++) {
        const nx = bx + dx * i;
        const ny = by + dy * i;
        if (nx < 0 || ny < 0 || nx >= state.cols || ny >= state.rows) break;
        const tile = state.tiles[ny][nx];
        if (tile === TileType.WALL) break;
        danger.add(`${nx},${ny}`);
        if (tile === TileType.BLOCK) break;
      }
    }
  }

  private isWalkable(state: GameState, x: number, y: number): boolean {
    if (x < 0 || y < 0 || x >= state.cols || y >= state.rows) return false;
    const tile = state.tiles[y][x];
    if (tile === TileType.WALL || tile === TileType.BLOCK) return false;
    if (state.bombs.some((b) => b.gridX === x && b.gridY === y)) return false;
    return true;
  }

  private isEnemy(bot: PlayerState, other: PlayerState): boolean {
    if (other.id === bot.id || !other.alive) return false;
    if (bot.team !== 'none' && bot.team === other.team) return false;
    return true;
  }

  private isGoodBombSpot(state: GameState, bot: PlayerState, x: number, y: number): boolean {
    // Adjacent to a destructible block or within blast range of an enemy
    for (const { dx, dy } of DIRS) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < state.cols && ny < state.rows) {
        if (state.tiles[ny][nx] === TileType.BLOCK) return true;
      }
    }
    const range = bot.maxFireTimer > 0 ? 8 : bot.fireRange;
    for (const other of state.players) {
      if (!this.isEnemy(bot, other)) continue;
      const ex = Math.floor(other.x);
      const ey = Math.floor(other.y);
      if (ex === x && Math.abs(ey - y) <= range) return true;
      if (ey === y && Math.abs(ex - x) <= range) return true;
    }
    return false;
  }

  private shouldPlaceBomb(
    state: GameState,
    bot: PlayerState,
    gx: number,
    gy: number,
    currentDanger: Set<string>,
    activeFire: Set<string>,
    difficulty: AIDifficulty
  ): boolean {
    if (bot.activeBombs >= bot.maxBombs) return false;
    if (state.bombs.some((b) => b.gridX === gx && b.gridY === gy)) return false;
    if (!this.isGoodBombSpot(state, bot, gx, gy)) return false;

    // Easy bots hesitate more often
    if (difficulty === 'easy' && Math.random() < 0.55) return false;
    if (difficulty === 'normal' && Math.random() < 0.2) return false;

    // Simulate placing a bomb here and verify there is an escape route without active fire!
    const simulatedDanger = new Set(currentDanger);
    const range = bot.maxFireTimer > 0 ? 8 : bot.fireRange;
    this.markBlastZone(state, gx, gy, range, simulatedDanger);

    const escape = this.findStepToGoal(
      state,
      gx,
      gy,
      (x, y) => !simulatedDanger.has(`${x},${y}`),
      activeFire,
      4,
      `${gx},${gy}`
    );

    return escape !== null;
  }

  private wouldRemoteHitEnemy(
    state: GameState,
    bot: PlayerState,
    remoteBombs: GameState['bombs']
  ): boolean {
    const blast = new Set<string>();
    for (const b of remoteBombs) {
      this.markBlastZone(state, b.gridX, b.gridY, b.range, blast);
    }
    const myKey = `${Math.floor(bot.x)},${Math.floor(bot.y)}`;
    if (blast.has(myKey)) return false; // Never blow ourselves up

    return state.players.some(
      (p) => this.isEnemy(bot, p) && blast.has(`${Math.floor(p.x)},${Math.floor(p.y)}`)
    );
  }

  private findStepToGoal(
    state: GameState,
    startX: number,
    startY: number,
    isGoal: (x: number, y: number) => boolean,
    avoidTiles: Set<string>,
    maxDepth: number,
    blockedTileKey?: string
  ): Direction | null {
    const visited = new Set<string>([`${startX},${startY}`]);
    const queue: Array<{ x: number; y: number; firstDir: Direction; depth: number }> = [];

    for (const { dir, dx, dy } of DIRS) {
      const nx = startX + dx;
      const ny = startY + dy;
      const key = `${nx},${ny}`;
      if (key === blockedTileKey) continue;
      if (!this.isWalkable(state, nx, ny)) continue;
      if (avoidTiles.has(key)) continue;

      if (isGoal(nx, ny)) return dir;
      visited.add(key);
      queue.push({ x: nx, y: ny, firstDir: dir, depth: 1 });
    }

    while (queue.length > 0) {
      const curr = queue.shift()!;
      if (curr.depth >= maxDepth) continue;

      for (const { dx, dy } of DIRS) {
        const nx = curr.x + dx;
        const ny = curr.y + dy;
        const key = `${nx},${ny}`;
        if (visited.has(key) || key === blockedTileKey) continue;
        if (!this.isWalkable(state, nx, ny)) continue;
        if (avoidTiles.has(key)) continue;

        if (isGoal(nx, ny)) return curr.firstDir;
        visited.add(key);
        queue.push({ x: nx, y: ny, firstDir: curr.firstDir, depth: curr.depth + 1 });
      }
    }

    return null;
  }
}
