/**
 * Registry & demand-driven baker cache for 3D Avatar Studio characters used across
 * UI preview cards (Character Select, Main Menu, Topbar, Victory Stage) and the 2D arena renderer.
 */
import type { Direction } from '@iris-bomber/shared';
import { getBaseAvatarById } from '../avatar-studio/data/characters';
import { wardrobeService } from '../avatar-studio/services/wardrobeService';
import type { EquippedItemsMap } from '../avatar-studio/types/clothing';

export interface BakedAvatarSprite {
  /** width / height of every baked frame */
  aspect: number;
  idle: Record<Direction, HTMLCanvasElement>;
  walk: Record<Direction, HTMLCanvasElement[]>;
}

const playerRegistry = new Map<string, BakedAvatarSprite>();
const signatureCache = new Map<string, BakedAvatarSprite>();
const pendingSignatures = new Set<string>();
const listeners = new Set<() => void>();

let activeLocalPlayerId = 'local_demo_player';

/** Marker constant instructing the renderer to use the base 3D model's default outfit (e.g. for AI bots). */
export const DEFAULT_3D_OUTFIT_MARKER: Record<string, string | null> = Object.freeze({
  __useBaseDefault: '1',
});

export function setActiveAvatarLocalPlayerId(playerId: string): void {
  const next = playerId || 'local_demo_player';
  if (activeLocalPlayerId !== next) {
    activeLocalPlayerId = next;
    notifyBakedAvatarsUpdated();
  }
}

export function getActiveAvatarLocalPlayerId(): string {
  return activeLocalPlayerId;
}

export function onBakedAvatarReady(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function notifyBakedAvatarsUpdated(): void {
  for (const fn of listeners) {
    try {
      fn();
    } catch {
      // ignore listener errors
    }
  }
}

/**
 * Resolves the equipped 3D outfit items for a given 3D base avatar (`iris_chibi_male_v1` / `iris_chibi_female_v1`).
 * - If `explicitEquipped` is passed (e.g. online multiplayer peer or local match snapshot), uses it directly.
 * - If `DEFAULT_3D_OUTFIT_MARKER` is passed (e.g. AI bot), uses the base 3D avatar's clean default outfit.
 * - Otherwise resolves from the active local player's Avatar Studio wardrobe (live equipped items if matching
 *   base avatar, or the most recent saved outfit for that gender, or base default).
 */
export function resolveEquippedFor3dAvatar(
  avatar3dId: 'iris_chibi_male_v1' | 'iris_chibi_female_v1',
  explicitEquipped?: Record<string, string | null>,
  playerId = activeLocalPlayerId
): EquippedItemsMap {
  const baseDef = getBaseAvatarById(avatar3dId);
  if (explicitEquipped) {
    if (explicitEquipped.__useBaseDefault === '1') {
      return { ...baseDef.defaultEquipped };
    }
    return { ...(explicitEquipped as EquippedItemsMap) };
  }

  const loaded = wardrobeService.load(playerId);
  if (loaded.avatarId === avatar3dId) {
    return { ...loaded.equippedItems };
  }

  const matchingSaved = loaded.savedOutfits.find((o) => o.avatarId === avatar3dId);
  if (matchingSaved) {
    return { ...matchingSaved.equippedItems };
  }

  return { ...baseDef.defaultEquipped };
}

/**
 * Helper for match launchers (`App`, `SinglePlayerSetup`, `RankedView`, `MultiplayerView`)
 * to snapshot the local player's 3D outfit if they selected a 3D character.
 */
export function getLocalPlayerEquippedForCharacter(
  playerId: string,
  characterId: string
): Record<string, string | null> | undefined {
  if (characterId === 'avatar_male') {
    return resolveEquippedFor3dAvatar('iris_chibi_male_v1', undefined, playerId) as Record<
      string,
      string | null
    >;
  }
  if (characterId === 'avatar_female') {
    return resolveEquippedFor3dAvatar('iris_chibi_female_v1', undefined, playerId) as Record<
      string,
      string | null
    >;
  }
  return undefined;
}

function buildSignature(avatar3dId: string, equipped: EquippedItemsMap): string {
  const keys = Object.keys(equipped).sort();
  const pairs = keys.map((k) => `${k}:${equipped[k as keyof EquippedItemsMap] ?? ''}`);
  return `${avatar3dId}|${pairs.join(',')}`;
}

export function ensureBakedAvatarSprite(
  avatar3dId: 'iris_chibi_male_v1' | 'iris_chibi_female_v1',
  explicitEquipped?: Record<string, string | null>
): BakedAvatarSprite | null {
  if (typeof document === 'undefined') return null;

  const equipped = resolveEquippedFor3dAvatar(avatar3dId, explicitEquipped);
  const sig = buildSignature(avatar3dId, equipped);
  const cached = signatureCache.get(sig);
  if (cached) return cached;

  if (!pendingSignatures.has(sig)) {
    pendingSignatures.add(sig);
    import('../avatar-studio/services/avatarSpriteBaker')
      .then(({ bakeAvatarSprites }) =>
        bakeAvatarSprites([{ avatarId: avatar3dId, equipped }])
      )
      .then((sprites) => {
        pendingSignatures.delete(sig);
        if (sprites[0]) {
          signatureCache.set(sig, sprites[0]);
          notifyBakedAvatarsUpdated();
        }
      })
      .catch(() => {
        pendingSignatures.delete(sig);
      });
  }

  return null;
}

export function getBakedAvatarFrame(
  avatar3dId: 'iris_chibi_male_v1' | 'iris_chibi_female_v1',
  facing: Direction,
  animTime: number,
  isMoving: boolean,
  explicitEquipped?: Record<string, string | null>
): HTMLCanvasElement | null {
  const sprite = ensureBakedAvatarSprite(avatar3dId, explicitEquipped);
  if (!sprite) return null;
  const frames = sprite.walk[facing];
  if (isMoving && frames && frames.length > 0) {
    // Smooth 6-frame walk cycle synced to both arena animTime and slow UI preview animTime
    const idx = Math.floor(Math.abs(animTime) * 1.5) % frames.length;
    return frames[idx] ?? sprite.idle[facing] ?? null;
  }
  return sprite.idle[facing] ?? null;
}

const glbCache = new Map<string, BakedAvatarSprite>();
const pendingGlbs = new Set<string>();

export function ensureBakedGlbSprite(model3dPath: string): BakedAvatarSprite | null {
  if (typeof document === 'undefined' || !model3dPath) return null;
  const cached = glbCache.get(model3dPath);
  if (cached) return cached;

  if (!pendingGlbs.has(model3dPath)) {
    pendingGlbs.add(model3dPath);
    import('../avatar-studio/services/avatarSpriteBaker')
      .then(({ bakeStandaloneGlbSprite }) => bakeStandaloneGlbSprite(model3dPath))
      .then((sprite) => {
        pendingGlbs.delete(model3dPath);
        if (sprite) {
          glbCache.set(model3dPath, sprite);
          notifyBakedAvatarsUpdated();
        }
      })
      .catch(() => {
        pendingGlbs.delete(model3dPath);
      });
  }
  return null;
}

export function getBakedGlbFrame(
  model3dPath: string,
  facing: Direction,
  animTime: number,
  isMoving: boolean
): HTMLCanvasElement | null {
  const sprite = ensureBakedGlbSprite(model3dPath);
  if (!sprite) return null;
  const frames = sprite.walk[facing];
  if (isMoving && frames && frames.length > 0) {
    const idx = Math.floor(Math.abs(animTime) * 1.5) % frames.length;
    return frames[idx] ?? sprite.idle[facing] ?? null;
  }
  return sprite.idle[facing] ?? null;
}

export function registerBakedAvatar(playerId: string, sprite: BakedAvatarSprite): void {
  playerRegistry.set(playerId, sprite);
  notifyBakedAvatarsUpdated();
}

export function getBakedAvatar(playerId: string): BakedAvatarSprite | undefined {
  return playerRegistry.get(playerId);
}

export function clearBakedAvatars(): void {
  playerRegistry.clear();
}
