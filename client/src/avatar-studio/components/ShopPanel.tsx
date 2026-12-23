import React, { useState } from 'react';
import { Check, Coins, Eye, ShoppingBag } from 'lucide-react';
import {
  EQUIPMENT_SLOT_LABELS,
  RARITY_META,
} from '../data/clothingItems';
import { getShopCatalog } from '../services/shopService';
import type {
  AvatarItem,
  EquippedItemsMap,
  ItemRarity,
} from '../types/clothing';

interface ShopPanelProps {
  ownedItems: string[];
  equippedItems: EquippedItemsMap;
  demoCoins: number;
  previewItemId: string | null;
  onPreviewItem: (item: AvatarItem) => void;
  onPurchaseItem: (itemId: string) => void;
  onEquipOwnedItem: (itemId: string) => void;
  onRefillDemoCoins: () => void;
}

const RARITY_TABS: Array<{ id: ItemRarity | 'all'; labelTh: string }> = [
  { id: 'all', labelTh: 'ทั้งหมด' },
  { id: 'common', labelTh: 'Common' },
  { id: 'rare', labelTh: 'Rare' },
  { id: 'epic', labelTh: 'Epic' },
  { id: 'legendary', labelTh: 'Legendary' },
  { id: 'limited', labelTh: 'Limited Edition' },
];

export const ShopPanel: React.FC<ShopPanelProps> = ({
  ownedItems,
  equippedItems,
  demoCoins,
  previewItemId,
  onPreviewItem,
  onPurchaseItem,
  onEquipOwnedItem,
  onRefillDemoCoins,
}) => {
  const [rarityFilter, setRarityFilter] = useState<ItemRarity | 'all'>('all');
  const items = getShopCatalog(rarityFilter);
  const ownedSet = new Set(ownedItems);

  return (
    <div className="as-side-card">
      <div className="as-section-header">
        <div className="as-shop-title-row">
          <h3>ร้านค้าแฟชั่น (Cosmetic Shop)</h3>
          <button
            type="button"
            className="as-btn as-btn-cyan as-btn-xs"
            onClick={onRefillDemoCoins}
            title="เติมเหรียญทดลองฟรีสำหรับทดสอบระบบร้านค้า"
          >
            <Coins size={14} /> +2,000 เหรียญทดลอง
          </button>
        </div>
        <p>
          ใช้ <b>เหรียญทดลองในเกม (Demo Coins)</b> เท่านั้น (ไม่มีการตัดเงินจริง) — คลิกปุ่ม{' '}
          <b>ลองใส่ 3D</b> เพื่อดูชุดบนตัวละครก่อนตัดสินใจซื้อ
        </p>
      </div>

      {/* Rarity Filter Tabs: Common / Rare / Epic / Legendary / Limited Edition */}
      <div className="as-filter-pills">
        {RARITY_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`as-filter-pill ${rarityFilter === tab.id ? 'active' : ''}`}
            onClick={() => setRarityFilter(tab.id)}
          >
            {tab.labelTh}
          </button>
        ))}
      </div>

      <div className="as-shop-grid">
        {items.map((item) => {
          const owned = ownedSet.has(item.itemId);
          const equipped = equippedItems[item.slot] === item.itemId;
          const previewing = previewItemId === item.itemId;
          const rarity = RARITY_META[item.rarity];
          const affordable = demoCoins >= item.price;

          return (
            <div
              key={item.itemId}
              className={`as-shop-card ${previewing ? 'selected' : ''}`}
              style={{ borderColor: previewing ? rarity.color : undefined }}
            >
              <div className="as-shop-card-top">
                <div
                  className="as-item-thumb"
                  style={{
                    background: `linear-gradient(135deg, ${item.placeholderStyle.primaryColor} 0%, ${item.placeholderStyle.secondaryColor} 100%)`,
                    borderColor: rarity.color,
                  }}
                >
                  <span className="as-thumb-3d-tag">3D</span>
                </div>

                <div className="as-shop-card-meta">
                  <span
                    className="as-rarity-badge"
                    style={{ color: rarity.color, background: rarity.bg, borderColor: rarity.color }}
                  >
                    {rarity.labelEn}
                  </span>
                  <strong>{item.nameTh}</strong>
                  <small>{EQUIPMENT_SLOT_LABELS[item.slot].th}</small>
                </div>
              </div>

              <p className="as-shop-desc">{item.descriptionTh}</p>

              <div className="as-shop-card-footer">
                <span className="as-shop-price">
                  {owned ? '✅ เป็นเจ้าของแล้ว' : `🪙 ${item.price.toLocaleString()}`}
                </span>

                <div className="as-shop-actions">
                  <button
                    type="button"
                    className={`as-btn as-btn-xs ${previewing ? 'as-btn-cyan' : 'as-btn-ghost'}`}
                    onClick={() => onPreviewItem(item)}
                  >
                    <Eye size={13} /> ลองใส่ 3D
                  </button>

                  {owned ? (
                    <button
                      type="button"
                      className={`as-btn as-btn-xs ${equipped ? 'as-btn-ghost' : 'as-btn-green'}`}
                      disabled={equipped}
                      onClick={() => onEquipOwnedItem(item.itemId)}
                    >
                      <Check size={13} /> {equipped ? 'ใส่อยู่' : 'สวมใส่'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="as-btn as-btn-xs as-btn-gold"
                      disabled={!affordable}
                      onClick={() => onPurchaseItem(item.itemId)}
                    >
                      <ShoppingBag size={13} /> ซื้อ
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
