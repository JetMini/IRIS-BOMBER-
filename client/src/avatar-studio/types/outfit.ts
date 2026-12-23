/**
 * IRIS BOMBER — AVATAR STUDIO
 * Saved Outfit Preset Types
 */
import type { AvatarGender } from './avatar';
import type { EquippedItemsMap } from './clothing';

export interface SavedOutfit {
  outfitId: string;
  name: string;
  avatarId: string;
  gender: AvatarGender;
  equippedItems: EquippedItemsMap;
  createdAt: string;
  updatedAt: string;
}
