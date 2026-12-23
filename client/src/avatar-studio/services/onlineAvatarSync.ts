/**
 * IRIS BOMBER — AVATAR STUDIO
 * Online Account Sync Service (REST client for `/api/avatar-studio*`).
 *
 * - Guest players continue using isolated `localStorage` seamlessly.
 * - Authenticated account players automatically load & sync their 3D Avatar,
 *   Wardrobe, Saved Outfits, and Server-Verified Shop Purchases with SQLite!
 */
import { getSavedToken } from '../../services/api';
import { getBaseAvatarById } from '../data/characters';
import { getDefaultOwnedItemIds } from '../data/demoInventory';
import type { PlayerAvatar } from '../types/avatar';
import type { EquippedItemsMap } from '../types/clothing';
import type { SavedOutfit } from '../types/outfit';
import { sanitizeOwnedEquipment, wardrobeService } from './wardrobeService';

interface ServerAvatarProfilePayload {
  userId: string;
  avatarId: string;
  gender: 'male' | 'female';
  demoCoins: number;
  ownedItems: string[];
  equippedItems: Record<string, string | null>;
  savedOutfits: SavedOutfit[];
  updatedAt: string;
}

function mapServerToPlayerAvatar(srv: ServerAvatarProfilePayload): PlayerAvatar {
  const base = getBaseAvatarById(srv.avatarId);
  const mergedOwned = Array.from(new Set([...getDefaultOwnedItemIds(), ...(srv.ownedItems ?? [])]));
  return {
    playerId: srv.userId,
    avatarId: base.avatarId,
    gender: base.gender,
    demoCoins: typeof srv.demoCoins === 'number' ? srv.demoCoins : 3500,
    ownedItems: mergedOwned,
    equippedItems: sanitizeOwnedEquipment(
      (srv.equippedItems ?? base.defaultEquipped) as EquippedItemsMap,
      mergedOwned
    ),
    savedOutfits: Array.isArray(srv.savedOutfits) ? srv.savedOutfits : [],
    updatedAt: srv.updatedAt || new Date().toISOString(),
  };
}

export async function fetchOnlineAvatarProfile(): Promise<PlayerAvatar | null> {
  const token = getSavedToken();
  if (!token) return null;
  try {
    const res = await fetch('/api/avatar-studio', {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { avatarProfile?: ServerAvatarProfilePayload };
    if (!data.avatarProfile) return null;
    const mapped = mapServerToPlayerAvatar(data.avatarProfile);
    wardrobeService.save(mapped);
    return mapped;
  } catch {
    return null;
  }
}

export async function pushOnlineAvatarState(state: PlayerAvatar): Promise<PlayerAvatar | null> {
  const token = getSavedToken();
  if (!token) return null;
  try {
    const res = await fetch('/api/avatar-studio', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        avatarId: state.avatarId,
        gender: state.gender,
        equippedItems: state.equippedItems,
        savedOutfits: state.savedOutfits,
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { avatarProfile?: ServerAvatarProfilePayload };
    if (!data.avatarProfile) return null;
    const mapped = mapServerToPlayerAvatar(data.avatarProfile);
    wardrobeService.save(mapped);
    return mapped;
  } catch {
    return null;
  }
}

export async function purchaseOnlineShopItem(
  itemId: string,
  autoEquip = true
): Promise<{ ok: true; nextState: PlayerAvatar } | { ok: false; errorTh: string } | null> {
  const token = getSavedToken();
  if (!token) return null;
  try {
    const res = await fetch('/api/avatar-studio/purchase', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ itemId, autoEquip }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      avatarProfile?: ServerAvatarProfilePayload;
      error?: string;
    };
    if (!res.ok || !data.avatarProfile) {
      return { ok: false, errorTh: data.error || 'ไม่สามารถสั่งซื้อบนเซิร์ฟเวอร์ได้' };
    }
    const mapped = mapServerToPlayerAvatar(data.avatarProfile);
    wardrobeService.save(mapped);
    return { ok: true, nextState: mapped };
  } catch {
    return null;
  }
}

export async function refillOnlineDemoCoins(): Promise<PlayerAvatar | null> {
  const token = getSavedToken();
  if (!token) return null;
  try {
    const res = await fetch('/api/avatar-studio/refill-demo', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { avatarProfile?: ServerAvatarProfilePayload };
    if (!data.avatarProfile) return null;
    const mapped = mapServerToPlayerAvatar(data.avatarProfile);
    wardrobeService.save(mapped);
    return mapped;
  } catch {
    return null;
  }
}

export function getLocalAvatarSummaryForRoom(playerId: string, selectedCharacterId?: string) {
  const loaded = wardrobeService.load(playerId);
  const targetAvatarId =
    selectedCharacterId === 'avatar_female'
      ? 'iris_chibi_female_v1'
      : selectedCharacterId === 'avatar_male'
      ? 'iris_chibi_male_v1'
      : loaded.avatarId;
  const targetGender: 'male' | 'female' =
    targetAvatarId === 'iris_chibi_female_v1' ? 'female' : 'male';
  const baseDef = getBaseAvatarById(targetAvatarId);
  const resolvedEquipped =
    loaded.avatarId === targetAvatarId
      ? loaded.equippedItems
      : loaded.savedOutfits.find((o) => o.avatarId === targetAvatarId)?.equippedItems ??
        baseDef.defaultEquipped;
  const equippedCount = Object.values(resolvedEquipped).filter(Boolean).length;
  return {
    avatarId: targetAvatarId,
    gender: targetGender,
    equippedCount,
    outfitLabel: loaded.savedOutfits[0]?.name,
    equippedItems: resolvedEquipped as Record<string, string | null>,
  };
}
