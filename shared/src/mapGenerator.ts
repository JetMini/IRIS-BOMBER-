/**
 * Procedural Arena Map Generator for IRIS BOMBER.
 * Generates classic grid-based arenas with:
 * - Outer indestructible boundary walls
 * - Checkerboard indestructible interior pillars
 * - Guaranteed safe L-shaped spawn pockets for 2 to 8 players
 * - Randomized destructible obstacles
 * - Map-specific special tiles (Ice World slippery patches, Volcano lava vents)
 */
import { GAME_CONSTANTS } from './constants.js';
import { type LavaHazardState, type MapId, TileType } from './types.js';

export interface GeneratedArena {
  cols: number;
  rows: number;
  tiles: TileType[][];
  spawnPoints: Array<{ x: number; y: number }>;
  hazards: LavaHazardState[];
}

/** Simple mulberry32 seeded PRNG for deterministic or random arena layouts */
function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Computes balanced spawn coordinates for up to 8 players.
 * Corners first (ideal for 2-4 players), then edge midpoints (for 5-8 players).
 */
export function getSpawnPoints(cols: number, rows: number): Array<{ x: number; y: number }> {
  const midX = Math.floor(cols / 2);
  const midY = Math.floor(rows / 2);
  // Ensure midpoints land on odd coordinates (open lanes, not pillars)
  const safeMidX = midX % 2 === 0 ? midX - 1 : midX;
  const safeMidY = midY % 2 === 0 ? midY - 1 : midY;

  return [
    { x: 1, y: 1 },                         // 1: Top-left
    { x: cols - 2, y: rows - 2 },           // 2: Bottom-right
    { x: cols - 2, y: 1 },                  // 3: Top-right
    { x: 1, y: rows - 2 },                  // 4: Bottom-left
    { x: safeMidX, y: 1 },                  // 5: Top-center
    { x: safeMidX, y: rows - 2 },           // 6: Bottom-center
    { x: 1, y: safeMidY },                  // 7: Left-center
    { x: cols - 2, y: safeMidY },           // 8: Right-center
  ];
}

export function generateArena(
  mapId: MapId,
  playerCount: number,
  seed = Date.now()
): GeneratedArena {
  const isXlMap = mapId === 'cyber_city' || mapId === 'sky_castle';
  const useLarge = playerCount > 4;
  const { cols, rows } = isXlMap
    ? GAME_CONSTANTS.XL_ARENA
    : useLarge
    ? GAME_CONSTANTS.LARGE_ARENA
    : GAME_CONSTANTS.SMALL_ARENA;

  const rng = createRng(seed);
  const tiles: TileType[][] = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => TileType.EMPTY)
  );

  // 1. Place indestructible outer border and checkerboard interior pillars
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const isBorder = x === 0 || y === 0 || x === cols - 1 || y === rows - 1;
      const isPillar = x % 2 === 0 && y % 2 === 0;
      if (isBorder || isPillar) {
        tiles[y][x] = TileType.WALL;
      }
    }
  }

  // 2. Reserve safe L-shaped spawn pockets so every player can place a bomb & escape
  const spawnPoints = getSpawnPoints(cols, rows);
  const activeSpawns = spawnPoints.slice(0, Math.max(2, Math.min(8, playerCount)));
  const safeZone = new Set<string>();

  for (const sp of activeSpawns) {
    safeZone.add(`${sp.x},${sp.y}`);
    // Clear immediate orthogonal neighbors inside the arena
    const neighbors = [
      { x: sp.x + 1, y: sp.y },
      { x: sp.x - 1, y: sp.y },
      { x: sp.x, y: sp.y + 1 },
      { x: sp.x, y: sp.y - 1 },
    ];
    for (const n of neighbors) {
      if (n.x > 0 && n.x < cols - 1 && n.y > 0 && n.y < rows - 1) {
        safeZone.add(`${n.x},${n.y}`);
      }
    }
  }

  // 3. Fill destructible obstacles with map-tuned density
  const blockDensity =
    mapId === 'forest' ? 0.68 : mapId === 'desert' ? 0.62 : mapId === 'ice' ? 0.6 : 0.64;

  for (let y = 1; y < rows - 1; y++) {
    for (let x = 1; x < cols - 1; x++) {
      if (tiles[y][x] !== TileType.EMPTY) continue;
      if (safeZone.has(`${x},${y}`)) continue;
      if (rng() < blockDensity) {
        tiles[y][x] = TileType.BLOCK;
      }
    }
  }

  // 4. Add map-specific environmental tiles
  const hazards: LavaHazardState[] = [];

  if (mapId === 'ice') {
    // Sprinkle slippery ice patches on open floor lanes (outside spawn centers)
    for (let y = 1; y < rows - 1; y++) {
      for (let x = 1; x < cols - 1; x++) {
        if (tiles[y][x] === TileType.EMPTY && !safeZone.has(`${x},${y}`)) {
          if (rng() < 0.45) {
            tiles[y][x] = TileType.ICE;
          }
        }
      }
    }
  } else if (mapId === 'volcano') {
    // Place 4 to 6 periodic lava vents near the center lanes
    const candidates: Array<{ x: number; y: number }> = [];
    for (let y = 3; y < rows - 3; y++) {
      for (let x = 3; x < cols - 3; x++) {
        if (tiles[y][x] !== TileType.WALL && !safeZone.has(`${x},${y}`)) {
          candidates.push({ x, y });
        }
      }
    }
    const ventCount = useLarge ? 6 : 4;
    for (let i = 0; i < ventCount && candidates.length > 0; i++) {
      const idx = Math.floor(rng() * candidates.length);
      const chosen = candidates.splice(idx, 1)[0];
      tiles[chosen.y][chosen.x] = TileType.LAVA_VENT;
      hazards.push({
        gridX: chosen.x,
        gridY: chosen.y,
        phase: 'idle',
        timer: 4 + i * 2.2, // Staggered eruptions
      });
    }
  }

  return {
    cols,
    rows,
    tiles,
    spawnPoints,
    hazards,
  };
}
