/**
 * IRIS BOMBER — AVATAR STUDIO
 * Modular 10-Slot Clothing & Cosmetic Catalog Types
 */
import type { AvatarGender, SkeletonVersion } from './avatar';

/**
 * All 10 independent equipment slots defined by the Avatar Studio standard.
 */
export type EquipmentSlot =
  | 'hair'
  | 'top'
  | 'jacket'
  | 'bottom'
  | 'shoes'
  | 'hat'
  | 'glasses'
  | 'faceAccessory'
  | 'backAccessory'
  | 'specialEffect';

export type EquippedItemsMap = Partial<Record<EquipmentSlot, string | null>>;

/**
 * UI Customization Categories (maps cleanly onto the 10 equipment slots,
 * separating Pants vs Skirts and Special Costumes for player convenience).
 */
export type ClothingCategory =
  | 'hair'
  | 'shirts'
  | 'jackets'
  | 'pants'
  | 'skirts'
  | 'shoes'
  | 'hats'
  | 'glasses'
  | 'accessories'
  | 'specialCostumes';

export type ItemRarity =
  | 'common'
  | 'rare'
  | 'epic'
  | 'legendary'
  | 'limited';

/**
 * Procedural 3D Placeholder Mesh Archetype used when an external GLB file
 * has not yet been placed in `public/assets/clothing/...`.
 * Clearly labeled in UI as a 3D Rigged Placeholder — never faked as final GLB art.
 */
export type PlaceholderMeshKind =
  | 'hair_spiky'
  | 'hair_bob'
  | 'hair_ponytail'
  | 'shirt_tee'
  | 'shirt_jersey'
  | 'shirt_tunic'
  | 'jacket_bomber'
  | 'jacket_hoodie'
  | 'jacket_royal_coat'
  | 'pants_cargo'
  | 'pants_jeans'
  | 'pants_jogger'
  | 'skirt_pleated'
  | 'skirt_starlight'
  | 'shoes_sneakers'
  | 'shoes_boots'
  | 'shoes_cyber'
  | 'hat_cap'
  | 'hat_crown'
  | 'hat_beret'
  | 'glasses_visor'
  | 'glasses_round'
  | 'glasses_star'
  | 'face_mask'
  | 'face_blush_star'
  | 'back_jetpack'
  | 'back_wings'
  | 'back_cape'
  | 'fx_star_ring'
  | 'fx_cyber_aura';

export interface AvatarItem {
  itemId: string;
  name: string;
  nameTh: string;
  description: string;
  descriptionTh: string;
  category: ClothingCategory;
  slot: EquipmentSlot;
  rarity: ItemRarity;
  /** Fictional demo currency price (0 for default starter items) */
  price: number;
  modelPath: string;
  thumbnailPath: string;
  skeletonVersion: SkeletonVersion;
  isDefault: boolean;
  genderCompatibility: AvatarGender | 'unisex';
  /** If part of a Complete Costume Set in Special Costumes / Shop */
  bundleItemIds?: string[];
  placeholderStyle: {
    kind: PlaceholderMeshKind;
    primaryColor: string;
    secondaryColor: string;
    emissiveColor?: string;
  };
}
