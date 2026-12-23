/**
 * IRIS BOMBER — AVATAR STUDIO
 * Core Avatar & Skeleton Standard Types (IRIS_HUMANOID_RIG_V1)
 */
import type { EquippedItemsMap } from './clothing';
import type { SavedOutfit } from './outfit';

export const SKELETON_STANDARD_VERSION = 'IRIS_HUMANOID_RIG_V1' as const;
export type SkeletonVersion = typeof SKELETON_STANDARD_VERSION;

export type AvatarGender = 'male' | 'female';

export type AvatarAnimationClipName =
  | 'Idle'
  | 'Walk'
  | 'Run'
  | 'PlaceBomb'
  | 'Hit'
  | 'Victory'
  | 'Defeat';

export type AvatarCameraPreset = 'front' | 'side' | 'back' | 'free';

export type AvatarStudioTab =
  | 'character'
  | 'customize'
  | 'wardrobe'
  | 'shop'
  | 'outfits';

export interface BaseAvatarDefinition {
  avatarId: string;
  gender: AvatarGender;
  nameTh: string;
  nameEn: string;
  descriptionTh: string;
  modelPath: string;
  thumbnailPath: string;
  skeletonVersion: SkeletonVersion;
  skinColor: string;
  eyeColor: string;
  accentColor: string;
  defaultEquipped: EquippedItemsMap;
}

export interface PlayerAvatar {
  playerId: string;
  avatarId: string;
  gender: AvatarGender;
  demoCoins: number;
  ownedItems: string[];
  equippedItems: EquippedItemsMap;
  savedOutfits: SavedOutfit[];
  updatedAt: string;
}
