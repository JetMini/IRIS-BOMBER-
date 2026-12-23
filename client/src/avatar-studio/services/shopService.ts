/**
 * IRIS BOMBER — AVATAR STUDIO
 * Fictional Demo-Currency Cosmetic Shop Service.
 *
 * SAFETY & INTEGRITY RULES:
 * - Uses fictional demo coins ONLY (no real-money payment APIs, no fake real-money receipts).
 * - Prevents duplicate purchase of any unique item already in `ownedItems`.
 * - Verifies sufficient demo coin balance before unlocking.
 * - Designed so `purchaseWithDemoCoins` can later swap to an authoritative backend POST endpoint
 *   (never trust client localStorage for real-money transactions).
 */
import { AVATAR_ITEM_CATALOG, getAvatarItemById } from '../data/clothingItems';
import type { PlayerAvatar } from '../types/avatar';
import type { AvatarItem, ItemRarity } from '../types/clothing';
import { wardrobeService } from './wardrobeService';

export type ShopPurchaseResult =
  | { ok: true; nextState: PlayerAvatar; messageTh: string }
  | { ok: false; errorTh: string };

export function getShopCatalog(rarityFilter: ItemRarity | 'all' = 'all'): AvatarItem[] {
  const purchasable = AVATAR_ITEM_CATALOG.filter((item) => !item.isDefault && item.price > 0);
  if (rarityFilter === 'all') return purchasable;
  return purchasable.filter((item) => item.rarity === rarityFilter);
}

export function purchaseItemWithDemoCoins(
  state: PlayerAvatar,
  itemId: string,
  autoEquipAfterUnlock = true
): ShopPurchaseResult {
  const item = getAvatarItemById(itemId);
  if (!item) {
    return { ok: false, errorTh: 'ไม่พบไอเทมที่ต้องการในร้านค้า' };
  }

  // Prevent duplicate purchase of unique items
  if (state.ownedItems.includes(item.itemId)) {
    return { ok: false, errorTh: 'คุณเป็นเจ้าของไอเทมชิ้นนี้อยู่แล้ว ไม่สามารถซื้อซ้ำได้' };
  }

  if (state.demoCoins < item.price) {
    return {
      ok: false,
      errorTh: `เหรียญทดลอง (Demo Coins) ไม่พอ ขาดอีก ${(item.price - state.demoCoins).toLocaleString()} เหรียญ`,
    };
  }

  const nextOwned = [...state.ownedItems, item.itemId];
  const nextEquipped = autoEquipAfterUnlock
    ? { ...state.equippedItems, [item.slot]: item.itemId }
    : { ...state.equippedItems };

  const saved = wardrobeService.save({
    ...state,
    demoCoins: state.demoCoins - item.price,
    ownedItems: nextOwned,
    equippedItems: nextEquipped,
  });

  return {
    ok: true,
    nextState: saved,
    messageTh: `ปลดล็อก "${item.nameTh}" ด้วยเหรียญทดลอง ${item.price.toLocaleString()} เหรียญ เรียบร้อย!`,
  };
}

/**
 * Allows refilling fictional Demo Coins during prototype testing so beginners can test all items.
 */
export function grantDemoTestingCoins(state: PlayerAvatar, amount = 2000): PlayerAvatar {
  return wardrobeService.save({
    ...state,
    demoCoins: state.demoCoins + amount,
  });
}
