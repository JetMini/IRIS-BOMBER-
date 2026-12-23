import React, { useState } from 'react';
import { Check, ShoppingBag, XCircle } from 'lucide-react';
import {
  AVATAR_ITEM_CATALOG,
  CLOTHING_CATEGORIES_META,
  EQUIPMENT_SLOT_LABELS,
  RARITY_META,
} from '../data/clothingItems';
import type {
  ClothingCategory,
  EquipmentSlot,
  EquippedItemsMap,
} from '../types/clothing';

interface WardrobePanelProps {
  ownedItems: string[];
  equippedItems: EquippedItemsMap;
  onEquipOwned: (itemId: string) => void;
  onUnequipSlot: (slot: EquipmentSlot) => void;
  onGoToShop: () => void;
}

export const WardrobePanel: React.FC<WardrobePanelProps> = ({
  ownedItems,
  equippedItems,
  onEquipOwned,
  onUnequipSlot,
  onGoToShop,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<ClothingCategory | 'all'>('all');
  const ownedSet = new Set(ownedItems);

  const ownedCatalogItems = AVATAR_ITEM_CATALOG.filter(
    (item) =>
      ownedSet.has(item.itemId) &&
      (categoryFilter === 'all' || item.category === categoryFilter)
  );

  return (
    <div className="as-side-card">
      <div className="as-section-header">
        <div className="as-shop-title-row">
          <h3>ตู้เสื้อผ้าของฉัน (My Wardrobe)</h3>
          <span className="as-tag-equipped">สะสมแล้ว {ownedItems.length} ชิ้น</span>
        </div>
        <p>แสดงเสื้อผ้าและเครื่องประดับทั้งหมดที่คุณเป็นเจ้าของ สามารถกดสวมใส่หรือถอดออกได้ทันที</p>
      </div>

      <div className="as-filter-pills">
        <button
          type="button"
          className={`as-filter-pill ${categoryFilter === 'all' ? 'active' : ''}`}
          onClick={() => setCategoryFilter('all')}
        >
          ทั้งหมด ({ownedItems.length})
        </button>
        {CLOTHING_CATEGORIES_META.map((cat) => (
          <button
            key={cat.id}
            type="button"
            className={`as-filter-pill ${categoryFilter === cat.id ? 'active' : ''}`}
            onClick={() => setCategoryFilter(cat.id)}
          >
            {cat.icon} {cat.labelTh}
          </button>
        ))}
      </div>

      {ownedCatalogItems.length === 0 ? (
        <div className="as-empty-box">
          <p>ยังไม่มีเสื้อผ้าในหมวดนี้ในตู้เสื้อผ้าของคุณ</p>
          <button type="button" className="as-btn as-btn-gold as-btn-xs" onClick={onGoToShop}>
            <ShoppingBag size={14} /> ไปดูไอเทมในร้านค้า
          </button>
        </div>
      ) : (
        <div className="as-shop-grid">
          {ownedCatalogItems.map((item) => {
            const equipped = equippedItems[item.slot] === item.itemId;
            const rarity = RARITY_META[item.rarity];
            return (
              <div
                key={item.itemId}
                className={`as-shop-card ${equipped ? 'selected' : ''}`}
              >
                <div className="as-shop-card-top">
                  <div
                    className="as-item-thumb"
                    style={{
                      background: `linear-gradient(135deg, ${item.placeholderStyle.primaryColor}, ${item.placeholderStyle.secondaryColor})`,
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

                <div className="as-shop-card-footer">
                  <span style={{ fontSize: '0.78rem', color: equipped ? '#4ade80' : '#94a3b8', fontWeight: 700 }}>
                    {equipped ? '● กำลังสวมใส่อยู่' : 'พร้อมสวมใส่'}
                  </span>
                  {equipped ? (
                    <button
                      type="button"
                      className="as-btn as-btn-xs as-btn-danger"
                      onClick={() => onUnequipSlot(item.slot)}
                    >
                      <XCircle size={13} /> ถอดออก
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="as-btn as-btn-xs as-btn-green"
                      onClick={() => onEquipOwned(item.itemId)}
                    >
                      <Check size={13} /> สวมใส่
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
