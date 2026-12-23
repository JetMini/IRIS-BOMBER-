/**
 * IRIS BOMBER — AVATAR STUDIO
 * Modular 10-Slot Clothing Equipment Rules & Validation Service.
 *
 * Enforces:
 * - Strict 1-item-per-slot exclusivity (no duplicate clothing occupying the same slot).
 * - Strict ownership verification before equipping into PlayerAvatar.
 * - Non-destructive live preview merging so players can try on unowned items in the 3D viewer
 *   before purchasing.
 */
import { AVATAR_ITEM_CATALOG, getAvatarItemById } from '../data/clothingItems';
import type { PlayerAvatar } from '../types/avatar';
import type {
  AvatarItem,
  ClothingCategory,
  EquipmentSlot,
  EquippedItemsMap,
} from '../types/clothing';
import { wardrobeService } from './wardrobeService';

export function isItemOwned(state: PlayerAvatar, itemId: string): boolean {
  return state.ownedItems.includes(itemId);
}

export function isItemEquipped(equipped: EquippedItemsMap, itemId: string): boolean {
  const item = getAvatarItemById(itemId);
  if (!item) return false;
  return equipped[item.slot] === itemId;
}

/**
 * Equips an OWNED item into its dedicated EquipmentSlot, automatically replacing
 * any previous item in that same slot (e.g. equipping a Skirt replaces Pants in `bottom`).
 */
export function equipOwnedItem(
  state: PlayerAvatar,
  itemId: string
): { ok: true; nextState: PlayerAvatar } | { ok: false; errorTh: string } {
  const item = getAvatarItemById(itemId);
  if (!item) {
    return { ok: false, errorTh: 'ไม่พบข้อมูลไอเทมนี้ในระบบ' };
  }
  if (!isItemOwned(state, itemId)) {
    return {
      ok: false,
      errorTh: 'คุณยังไม่ได้เป็นเจ้าของไอเทมนี้ กรุณาซื้อด้วยเหรียญทดลองก่อนสวมใส่จริง',
    };
  }

  const nextEquipped: EquippedItemsMap = {
    ...state.equippedItems,
    [item.slot]: item.itemId,
  };

  const saved = wardrobeService.save({
    ...state,
    equippedItems: nextEquipped,
  });

  return { ok: true, nextState: saved };
}

/**
 * Unequips whatever item currently occupies `slot`.
 */
export function unequipSlot(state: PlayerAvatar, slot: EquipmentSlot): PlayerAvatar {
  const nextEquipped: EquippedItemsMap = {
    ...state.equippedItems,
    [slot]: null,
  };
  return wardrobeService.save({
    ...state,
    equippedItems: nextEquipped,
  });
}

/**
 * Computes the live 3D viewer loadout by overlaying an optional preview item
 * onto the player's currently equipped items without mutating saved ownership.
 */
export function buildPreviewLoadout(
  baseEquipped: EquippedItemsMap,
  previewItem: AvatarItem | null
): EquippedItemsMap {
  if (!previewItem) return baseEquipped;
  return {
    ...baseEquipped,
    [previewItem.slot]: previewItem.itemId,
  };
}

export function getItemsByCategory(category: ClothingCategory): AvatarItem[] {
  return AVATAR_ITEM_CATALOG.filter((item) => item.category === category);
}
