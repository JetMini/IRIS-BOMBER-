import React from 'react';
import { Check, Eye, Lock } from 'lucide-react';
import { RARITY_META } from '../data/clothingItems';
import type { AvatarItem, EquippedItemsMap } from '../types/clothing';

interface ClothingInventoryProps {
  items: AvatarItem[];
  ownedItems: string[];
  equippedItems: EquippedItemsMap;
  selectedItemId: string | null;
  onSelectItem: (item: AvatarItem) => void;
}

const SLOT_ICON_MAP: Record<AvatarItem['category'], string> = {
  hair: '💇',
  shirts: '👕',
  jackets: '🧥',
  pants: '👖',
  skirts: '👗',
  shoes: '👟',
  hats: '🧢',
  glasses: '🕶️',
  accessories: '🎒',
  specialCostumes: '🌟',
};

export const ClothingInventory: React.FC<ClothingInventoryProps> = ({
  items,
  ownedItems,
  equippedItems,
  selectedItemId,
  onSelectItem,
}) => {
  const ownedSet = new Set(ownedItems);

  if (items.length === 0) {
    return (
      <div className="as-empty-box">
        ไม่มีไอเทมในหมวดหมู่นี้
      </div>
    );
  }

  return (
    <div className="as-inventory-grid">
      {items.map((item) => {
        const owned = ownedSet.has(item.itemId);
        const equipped = equippedItems[item.slot] === item.itemId;
        const selected = selectedItemId === item.itemId;
        const rarity = RARITY_META[item.rarity];

        return (
          <button
            key={item.itemId}
            type="button"
            className={`as-item-card ${selected ? 'selected' : ''} ${equipped ? 'equipped' : ''}`}
            onClick={() => onSelectItem(item)}
          >
            {/* High-clarity vector/gradient thumbnail swatch with category glyph */}
            <div
              className="as-item-thumb"
              style={{
                background: `linear-gradient(135deg, ${item.placeholderStyle.primaryColor} 0%, ${item.placeholderStyle.secondaryColor} 100%)`,
                borderColor: rarity.color,
              }}
            >
              <span className="as-thumb-glyph">{SLOT_ICON_MAP[item.category]}</span>
              <span className="as-thumb-3d-tag">3D</span>
            </div>

            <div className="as-item-body">
              <div className="as-item-name">{item.nameTh}</div>
              <div className="as-item-sub">
                <span style={{ color: rarity.color, fontWeight: 800 }}>{rarity.labelEn}</span>
                <span>•</span>
                {owned ? (
                  <span className="as-owned-text">มีแล้ว</span>
                ) : (
                  <span className="as-price-text">🪙 {item.price.toLocaleString()}</span>
                )}
              </div>
            </div>

            {/* Ownership / Equipped Status Pill */}
            <div className="as-item-status">
              {equipped ? (
                <span className="as-pill-equipped" title="สวมใส่อยู่">
                  <Check size={13} /> ใส่อยู่
                </span>
              ) : owned ? (
                <span className="as-pill-owned">เป็นเจ้าของ</span>
              ) : selected ? (
                <span className="as-pill-preview">
                  <Eye size={12} /> ลองใส่
                </span>
              ) : (
                <span className="as-pill-locked" title="ยังไม่ได้เป็นเจ้าของ (คลิกเพื่อลองใส่ 3D)">
                  <Lock size={12} />
                </span>
              )}
            </div>
          </button>
        );
      })}
    </div>
  );
};
