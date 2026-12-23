/**
 * IRIS BOMBER — AVATAR STUDIO
 * Initial Demo Inventory & Starter Fictional Currency Configuration.
 * Kept 100% isolated from existing IRIS BOMBER login/account localStorage keys.
 */
import { BASE_AVATARS } from './characters';
import { AVATAR_ITEM_CATALOG } from './clothingItems';
import type { PlayerAvatar } from '../types/avatar';

/** Fictional Demo Currency granted on first visit so players can test Shop purchases right away */
export const INITIAL_DEMO_COINS = 3500;

export function getDefaultOwnedItemIds(): string[] {
  const defaults = AVATAR_ITEM_CATALOG.filter((i) => i.isDefault).map((i) => i.itemId);
  // Also include 1 bonus starter hat & glasses so players can test Wardrobe equip/unequip immediately
  return Array.from(new Set([...defaults, 'hat_turbo_cap', 'glasses_retro_round']));
}

export function createInitialPlayerAvatar(playerId = 'local_demo_player'): PlayerAvatar {
  const maleBase = BASE_AVATARS[0];
  return {
    playerId,
    avatarId: maleBase.avatarId,
    gender: maleBase.gender,
    demoCoins: INITIAL_DEMO_COINS,
    ownedItems: getDefaultOwnedItemIds(),
    equippedItems: { ...maleBase.defaultEquipped },
    savedOutfits: [
      {
        outfitId: 'outfit_starter_male',
        name: 'ชุดเริ่มต้น อาร์เคดฟ้า',
        avatarId: BASE_AVATARS[0].avatarId,
        gender: 'male',
        equippedItems: { ...BASE_AVATARS[0].defaultEquipped },
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      {
        outfitId: 'outfit_starter_female',
        name: 'ชุดเริ่มต้น สตาร์ไลท์ชมพู',
        avatarId: BASE_AVATARS[1].avatarId,
        gender: 'female',
        equippedItems: { ...BASE_AVATARS[1].defaultEquipped },
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ],
    updatedAt: new Date().toISOString(),
  };
}
