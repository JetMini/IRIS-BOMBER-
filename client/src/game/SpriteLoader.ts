/**
 * Directional 4x4 Sprite Loader & Bounded LRU Cache for custom PNG characters.
 * Lazily loads only the needed direction (e.g. 'front' for idle UI cards) instead of all 16 PNGs,
 * and caps the cache size to keep decoded bitmap RAM footprint minimal.
 */
import type { Direction } from '@iris-bomber/shared';

type SpriteDirectionKey = 'front' | 'back' | 'left' | 'right';

interface SpriteSet {
  front?: HTMLImageElement[];
  back?: HTMLImageElement[];
  left?: HTMLImageElement[];
  right?: HTMLImageElement[];
}

const MAX_CACHED_CHARACTERS = 8;
const spriteCache = new Map<string, SpriteSet>();
/** Cached horizontal anatomical spine offset ratio (-0.5..+0.5) per `${basePath}/${dirKey}` */
const spineOffsetCache = new Map<string, number>();

function computeSpineOffsetRatioX(img: HTMLImageElement): number {
  if (typeof document === 'undefined' || img.naturalWidth === 0 || img.naturalHeight === 0) {
    return 0;
  }
  try {
    const sw = 48;
    const sh = 64;
    const c = document.createElement('canvas');
    c.width = sw;
    c.height = sh;
    const ctx = c.getContext('2d');
    if (!ctx) return 0;
    ctx.drawImage(img, 0, 0, sw, sh);
    const data = ctx.getImageData(0, 0, sw, sh).data;

    // Head band (12%..44% Y) + Feet band (84%..94% Y) ignores asymmetrical hand-held bomb sparks & side tails
    let sumHeadX = 0;
    let cntHead = 0;
    const yHeadMin = Math.floor(sh * 0.12);
    const yHeadMax = Math.floor(sh * 0.44);
    for (let y = yHeadMin; y <= yHeadMax; y++) {
      for (let x = 0; x < sw; x++) {
        const alpha = data[(y * sw + x) * 4 + 3];
        if (alpha > 180) {
          sumHeadX += x + 0.5;
          cntHead++;
        }
      }
    }

    let sumFeetX = 0;
    let cntFeet = 0;
    const yFeetMin = Math.floor(sh * 0.84);
    const yFeetMax = Math.floor(sh * 0.94);
    for (let y = yFeetMin; y <= yFeetMax; y++) {
      for (let x = 0; x < sw; x++) {
        const alpha = data[(y * sw + x) * 4 + 3];
        if (alpha > 180) {
          sumFeetX += x + 0.5;
          cntFeet++;
        }
      }
    }

    if (cntHead === 0 && cntFeet === 0) return 0;
    const headOffset = cntHead > 0 ? sumHeadX / cntHead / sw - 0.5 : 0;
    const feetOffset = cntFeet > 0 ? sumFeetX / cntFeet / sw - 0.5 : headOffset;
    return cntHead > 0 ? 0.55 * headOffset + 0.45 * feetOffset : feetOffset;
  } catch {
    return 0;
  }
}

function getOrLoadDirectionFrames(
  basePath: string,
  dirKey: SpriteDirectionKey,
  onlyFirstFrame: boolean
): HTMLImageElement[] {
  let set = spriteCache.get(basePath);
  if (set) {
    // Refresh LRU order
    spriteCache.delete(basePath);
    spriteCache.set(basePath, set);
  } else {
    if (spriteCache.size >= MAX_CACHED_CHARACTERS) {
      const oldestKey = spriteCache.keys().next().value;
      if (oldestKey) {
        const evicted = spriteCache.get(oldestKey);
        if (evicted) {
          for (const k of ['front', 'back', 'left', 'right'] as SpriteDirectionKey[]) {
            evicted[k]?.forEach((img) => {
              img.src = '';
            });
          }
        }
        spriteCache.delete(oldestKey);
      }
    }
    set = {};
    spriteCache.set(basePath, set);
  }

  let frames = set[dirKey];
  if (!frames) {
    const img1 = new Image();
    img1.decoding = 'async';
    img1.src = `${basePath}/${dirKey}_step1.png`;
    frames = [img1];
    set[dirKey] = frames;
  }

  // Only allocate steps 2..4 when the character actually starts walking!
  // Saves 75% of decoded PNG RAM across static UI cards & idle lobbies.
  if (!onlyFirstFrame && frames.length < 4) {
    for (let step = frames.length + 1; step <= 4; step++) {
      const img = new Image();
      img.decoding = 'async';
      img.src = `${basePath}/${dirKey}_step${step}.png`;
      frames.push(img);
    }
  }

  return frames;
}

export function clearUnusedSprites(keepBasePaths?: string[]): void {
  const keep = new Set(keepBasePaths ?? []);
  for (const [key, set] of spriteCache.entries()) {
    if (!keep.has(key)) {
      for (const k of ['front', 'back', 'left', 'right'] as SpriteDirectionKey[]) {
        set[k]?.forEach((img) => {
          img.src = '';
        });
      }
      spriteCache.delete(key);
    }
  }
}

export interface CharacterSpriteFrameResult {
  image: HTMLImageElement;
  /** Horizontal offset ratio of character's body centerline from image center (e.g. +0.115 when holding bomb on left) */
  spineOffsetRatioX: number;
}

export function getCharacterSpriteFrame(
  basePath: string,
  facing: Direction,
  animTime: number,
  isMoving: boolean
): CharacterSpriteFrameResult | null {
  if (typeof window === 'undefined') return null;

  const dirKey: SpriteDirectionKey =
    facing === 'up'
      ? 'back'
      : facing === 'left'
      ? 'left'
      : facing === 'right'
      ? 'right'
      : 'front';

  const frames = getOrLoadDirectionFrames(basePath, dirKey, !isMoving);
  const frameIndex = isMoving ? Math.floor(Math.abs(animTime) * 1.4) % frames.length : 0;
  const img = frames[frameIndex] ?? frames[0];

  if (img && img.complete && img.naturalWidth > 0) {
    const cacheKey = `${basePath}/${dirKey}`;
    let offset = spineOffsetCache.get(cacheKey);
    if (offset === undefined && frames[0]?.complete && frames[0].naturalWidth > 0) {
      offset = computeSpineOffsetRatioX(frames[0]);
      spineOffsetCache.set(cacheKey, offset);
    }
    return {
      image: img,
      spineOffsetRatioX: offset ?? 0,
    };
  }
  return null;
}
