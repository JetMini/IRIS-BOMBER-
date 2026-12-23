import React from 'react';
import { Check, Eye, ShoppingBag, Sparkles, XCircle } from 'lucide-react';
import {
  EQUIPMENT_SLOT_LABELS,
  RARITY_META,
  getAvatarItemById,
} from '../data/clothingItems';
import type {
  AvatarItem,
  EquipmentSlot,
  EquippedItemsMap,
} from '../types/clothing';

interface ClothingDetailsProps {
  selectedItem: AvatarItem | null;
  ownedItems: string[];
  equippedItems: EquippedItemsMap;
  demoCoins: number;
  onEquip: (itemId: string) => void;
  onUnequipSlot: (slot: EquipmentSlot) => void;
  onPurchase: (itemId: string) => void;
  onSaveOutfitShortcut: () => void;
}

const ORDERED_SLOTS: EquipmentSlot[] = [
  'hair',
  'top',
  'jacket',
  'bottom',
  'shoes',
  'hat',
  'glasses',
  'faceAccessory',
  'backAccessory',
  'specialEffect',
];

export const ClothingDetails: React.FC<ClothingDetailsProps> = ({
  selectedItem,
  ownedItems,
  equippedItems,
  demoCoins,
  onEquip,
  onUnequipSlot,
  onPurchase,
  onSaveOutfitShortcut,
}) => {
  const owned = selectedItem ? ownedItems.includes(selectedItem.itemId) : false;
  const isEquipped = selectedItem
    ? equippedItems[selectedItem.slot] === selectedItem.itemId
    : false;
  const rarity = selectedItem ? RARITY_META[selectedItem.rarity] : null;
  const canAfford = selectedItem ? demoCoins >= selectedItem.price : false;

  return (
    <div className="as-details-panel">
      {selectedItem && rarity ? (
        <div className="as-selected-card">
          <div className="as-selected-header">
            <span
              className="as-rarity-badge"
              style={{ color: rarity.color, background: rarity.bg, borderColor: rarity.color }}
            >
              ✦ {rarity.labelTh}
            </span>
            <span className="as-slot-tag">
              {EQUIPMENT_SLOT_LABELS[selectedItem.slot].en}
            </span>
          </div>

          <h3 className="as-detail-title">{selectedItem.nameTh}</h3>
          <div className="as-detail-en">{selectedItem.name}</div>

          <p className="as-detail-desc">{selectedItem.descriptionTh}</p>

          <div className="as-meta-box">
            <div>
              <span>ช่องสวมใส่:</span>
              <b>{EQUIPMENT_SLOT_LABELS[selectedItem.slot].th}</b>
            </div>
            <div>
              <span>สถานะ:</span>
              {isEquipped ? (
                <b style={{ color: '#4ade80' }}>สวมใส่อยู่</b>
              ) : owned ? (
                <b style={{ color: '#38bdf8' }}>มีในตู้เสื้อผ้าแล้ว</b>
              ) : (
                <b style={{ color: '#fde047' }}>กำลังทดลองสวมใส่ (Preview)</b>
              )}
            </div>
            <div>
              <span>ราคา (เหรียญทดลอง):</span>
              <b style={{ color: '#fde047' }}>
                {selectedItem.price === 0
                  ? 'ฟรี (ไอเทมเริ่มต้น)'
                  : `🪙 ${selectedItem.price.toLocaleString()} Demo Coins`}
              </b>
            </div>
            <div>
              <span>ไฟล์โมเดล 3D:</span>
              <code className="as-asset-path">{selectedItem.modelPath}</code>
            </div>
          </div>

          {/* Primary Equip / Unequip / Purchase Actions */}
          <div className="as-detail-actions">
            {owned ? (
              <>
                {!isEquipped ? (
                  <button
                    type="button"
                    className="as-btn as-btn-green as-btn-full"
                    onClick={() => onEquip(selectedItem.itemId)}
                  >
                    <Check size={18} /> สวมใส่ไอเทมนี้ (Equip)
                  </button>
                ) : (
                  <button
                    type="button"
                    className="as-btn as-btn-danger as-btn-full"
                    onClick={() => onUnequipSlot(selectedItem.slot)}
                  >
                    <XCircle size={18} /> ถอดไอเทมนี้ออก (Unequip)
                  </button>
                )}
              </>
            ) : (
              <>
                <div className="as-preview-notice">
                  <Eye size={15} /> คุณกำลังดูตัวอย่างชุดบนหุ่น 3D สามารถกดซื้อด้วยเหรียญทดลองเพื่อสวมใส่จริง
                </div>
                <button
                  type="button"
                  className="as-btn as-btn-gold as-btn-full"
                  disabled={!canAfford}
                  onClick={() => onPurchase(selectedItem.itemId)}
                >
                  <ShoppingBag size={18} />
                  {canAfford
                    ? `ซื้อและสวมใส่ (🪙 ${selectedItem.price.toLocaleString()})`
                    : `เหรียญทดลองไม่พอ (ขาด ${(selectedItem.price - demoCoins).toLocaleString()})`}
                </button>
              </>
            )}
          </div>
        </div>
      ) : (
        <div className="as-selected-card">
          <h3 className="as-detail-title">เลือกรายการเสื้อผ้าทางซ้าย</h3>
          <p className="as-detail-desc">
            คลิกที่ไอเทมใดก็ได้เพื่อทดลองสวมใส่บนตัวละคร 3D แบบสดๆ ทั้งไอเทมที่มีแล้วและยังไม่ได้ซื้อ
          </p>
        </div>
      )}

      {/* Live 10-Slot Equipment Summary & Instant Unequip */}
      <div className="as-slots-overview">
        <div className="as-slots-header">
          <h4>ช่องสวมใส่ทั้งหมด 10 ช่อง</h4>
          <button type="button" className="as-link-btn" onClick={onSaveOutfitShortcut}>
            <Sparkles size={13} /> บันทึกเซ็ตชุดนี้
          </button>
        </div>

        <div className="as-slots-list">
          {ORDERED_SLOTS.map((slot) => {
            const itemId = equippedItems[slot];
            const item = getAvatarItemById(itemId);
            return (
              <div key={slot} className="as-slot-row">
                <div className="as-slot-info">
                  <small>{EQUIPMENT_SLOT_LABELS[slot].th}</small>
                  <b>{item ? item.nameTh : '— ไม่ได้สวมใส่ —'}</b>
                </div>
                {item && (
                  <button
                    type="button"
                    className="as-slot-unequip"
                    onClick={() => onUnequipSlot(slot)}
                    title="ถอดชิ้นนี้ออก"
                  >
                    ถอด
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
