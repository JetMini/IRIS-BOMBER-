/**
 * IRIS BOMBER — AVATAR STUDIO
 * Wardrobe & Outfit Persistence Service.
 *
 * Uses an isolated localStorage namespace (`iris_bomber_avatar_studio_v1`) so it NEVER
 * overwrites or interferes with existing IRIS BOMBER login tokens or guest profiles.
 * Structured behind an `IAvatarStorageAdapter` interface ready for future Node/SQLite/PostgreSQL sync.
 */
import { getBaseAvatarById } from '../data/characters';
import { getAvatarItemById } from '../data/clothingItems';
import {
  createInitialPlayerAvatar,
  getDefaultOwnedItemIds,
} from '../data/demoInventory';
import type { PlayerAvatar } from '../types/avatar';
import type { EquippedItemsMap } from '../types/clothing';
import type { SavedOutfit } from '../types/outfit';

const STORAGE_PREFIX = 'iris_bomber_avatar_studio_v1';

export interface IAvatarStorageAdapter {
  loadPlayerAvatar(playerId: string): PlayerAvatar;
  savePlayerAvatar(state: PlayerAvatar): PlayerAvatar;
}

class LocalStorageAvatarAdapter implements IAvatarStorageAdapter {
  private keyFor(playerId: string): string {
    return `${STORAGE_PREFIX}:${playerId || 'local_demo_player'}`;
  }

  public loadPlayerAvatar(playerId: string): PlayerAvatar {
    const cleanId = playerId || 'local_demo_player';
    try {
      const raw = localStorage.getItem(this.keyFor(cleanId));
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PlayerAvatar>;
        const base = getBaseAvatarById(parsed.avatarId ?? 'iris_chibi_male_v1');
        const mergedOwned = Array.from(
          new Set([...getDefaultOwnedItemIds(), ...(parsed.ownedItems ?? [])])
        );
        return {
          playerId: cleanId,
          avatarId: base.avatarId,
          gender: base.gender,
          demoCoins: typeof parsed.demoCoins === 'number' ? parsed.demoCoins : 1000,
          ownedItems: mergedOwned,
          equippedItems: sanitizeOwnedEquipment(
            parsed.equippedItems ?? base.defaultEquipped,
            mergedOwned
          ),
          savedOutfits: Array.isArray(parsed.savedOutfits) ? parsed.savedOutfits : [],
          updatedAt: parsed.updatedAt ?? new Date().toISOString(),
        };
      }
    } catch {
      // Fall back cleanly if localStorage is unavailable or corrupted
    }
    const fresh = createInitialPlayerAvatar(cleanId);
    this.savePlayerAvatar(fresh);
    return fresh;
  }

  public savePlayerAvatar(state: PlayerAvatar): PlayerAvatar {
    const stamped: PlayerAvatar = {
      ...state,
      updatedAt: new Date().toISOString(),
    };
    try {
      localStorage.setItem(this.keyFor(state.playerId), JSON.stringify(stamped));
    } catch {
      // Ignore storage quota errors
    }
    return stamped;
  }
}

/**
 * Security & Integrity Guard:
 * Ensures only items actually present in `ownedItems` can remain persisted as equipped.
 * (Previewing unowned items happens strictly in transient UI state, never persisted as owned!)
 */
export function sanitizeOwnedEquipment(
  equipped: EquippedItemsMap,
  ownedItems: string[]
): EquippedItemsMap {
  const ownedSet = new Set(ownedItems);
  const clean: EquippedItemsMap = {};
  for (const [slotKey, itemId] of Object.entries(equipped)) {
    const slot = slotKey as keyof EquippedItemsMap;
    if (itemId && ownedSet.has(itemId) && getAvatarItemById(itemId)?.slot === slot) {
      clean[slot] = itemId;
    } else {
      clean[slot] = null;
    }
  }
  return clean;
}

class WardrobeService {
  private adapter: IAvatarStorageAdapter = new LocalStorageAvatarAdapter();

  public load(playerId = 'local_demo_player'): PlayerAvatar {
    return this.adapter.loadPlayerAvatar(playerId);
  }

  public save(avatar: PlayerAvatar): PlayerAvatar {
    return this.adapter.savePlayerAvatar({
      ...avatar,
      equippedItems: sanitizeOwnedEquipment(avatar.equippedItems, avatar.ownedItems),
    });
  }

  public switchBaseAvatar(state: PlayerAvatar, nextAvatarId: string): PlayerAvatar {
    const nextBase = getBaseAvatarById(nextAvatarId);
    // Keep currently worn non-null items if compatible, otherwise apply base defaults for empty core slots
    const nextEquipped: EquippedItemsMap = {
      ...nextBase.defaultEquipped,
      ...state.equippedItems,
    };
    // Swap default hair/top/bottom when switching gender if the player was still wearing the opposite base's defaults
    if (state.gender !== nextBase.gender) {
      const prevBase = getBaseAvatarById(state.avatarId);
      for (const slot of ['hair', 'top', 'bottom'] as const) {
        if (state.equippedItems[slot] === prevBase.defaultEquipped[slot]) {
          nextEquipped[slot] = nextBase.defaultEquipped[slot];
        }
      }
    }

    return this.save({
      ...state,
      avatarId: nextBase.avatarId,
      gender: nextBase.gender,
      equippedItems: nextEquipped,
    });
  }

  public saveNewOutfit(state: PlayerAvatar, rawName: string): PlayerAvatar {
    const name = rawName.trim().slice(0, 36) || `ชุดของฉัน #${state.savedOutfits.length + 1}`;
    const now = new Date().toISOString();
    const newOutfit: SavedOutfit = {
      outfitId: `outfit_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name,
      avatarId: state.avatarId,
      gender: state.gender,
      equippedItems: sanitizeOwnedEquipment(state.equippedItems, state.ownedItems),
      createdAt: now,
      updatedAt: now,
    };
    return this.save({
      ...state,
      savedOutfits: [newOutfit, ...state.savedOutfits],
    });
  }

  public renameOutfit(state: PlayerAvatar, outfitId: string, newName: string): PlayerAvatar {
    const clean = newName.trim().slice(0, 36);
    if (!clean) return state;
    return this.save({
      ...state,
      savedOutfits: state.savedOutfits.map((o) =>
        o.outfitId === outfitId ? { ...o, name: clean, updatedAt: new Date().toISOString() } : o
      ),
    });
  }

  public loadOutfit(state: PlayerAvatar, outfitId: string): PlayerAvatar {
    const found = state.savedOutfits.find((o) => o.outfitId === outfitId);
    if (!found) return state;
    const base = getBaseAvatarById(found.avatarId);
    return this.save({
      ...state,
      avatarId: base.avatarId,
      gender: base.gender,
      equippedItems: sanitizeOwnedEquipment(found.equippedItems, state.ownedItems),
    });
  }

  public deleteOutfit(state: PlayerAvatar, outfitId: string): PlayerAvatar {
    return this.save({
      ...state,
      savedOutfits: state.savedOutfits.filter((o) => o.outfitId !== outfitId),
    });
  }
}

export const wardrobeService = new WardrobeService();
