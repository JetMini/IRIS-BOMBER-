import React, { useState } from 'react';
import { Check, Edit3, FolderOpen, Save, Trash2 } from 'lucide-react';
import { getAvatarItemById } from '../data/clothingItems';
import type { SavedOutfit } from '../types/outfit';

interface OutfitManagerProps {
  savedOutfits: SavedOutfit[];
  onSaveNewOutfit: (name: string) => void;
  onLoadOutfit: (outfitId: string) => void;
  onRenameOutfit: (outfitId: string, newName: string) => void;
  onDeleteOutfit: (outfitId: string) => void;
}

export const OutfitManager: React.FC<OutfitManagerProps> = ({
  savedOutfits,
  onSaveNewOutfit,
  onLoadOutfit,
  onRenameOutfit,
  onDeleteOutfit,
}) => {
  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveNewOutfit(newName || `เซ็ตชุดสุดเท่ #${savedOutfits.length + 1}`);
    setNewName('');
  };

  const startEdit = (outfit: SavedOutfit) => {
    setEditingId(outfit.outfitId);
    setEditingText(outfit.name);
  };

  const commitEdit = (outfitId: string) => {
    if (editingText.trim()) {
      onRenameOutfit(outfitId, editingText.trim());
    }
    setEditingId(null);
  };

  return (
    <div className="as-side-card">
      <div className="as-section-header">
        <h3>เซ็ตชุดที่บันทึกไว้ (My Outfits)</h3>
        <p>
          บันทึกชุดที่กำลังสวมใส่บนหุ่น 3D เก็บไว้เป็นพรีเซ็ต เปลี่ยนชื่อ โหลดกลับมาใส่ หรือลบได้ทุกเมื่อ
          (บันทึกอัตโนมัติในเบราว์เซอร์ ไม่หายเมื่อรีเฟรช)
        </p>
      </div>

      <form className="as-outfit-create-form" onSubmit={handleCreate}>
        <input
          type="text"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="ตั้งชื่อเซ็ตชุดใหม่ เช่น ชุดแข่งนีออน..."
          maxLength={36}
        />
        <button type="submit" className="as-btn as-btn-gold">
          <Save size={16} /> บันทึกชุดปัจจุบัน
        </button>
      </form>

      {savedOutfits.length === 0 ? (
        <div className="as-empty-box">ยังไม่มีเซ็ตชุดที่บันทึกไว้ กดบันทึกชุดปัจจุบันได้เลย!</div>
      ) : (
        <div className="as-outfit-list">
          {savedOutfits.map((outfit) => {
            const wornNames = Object.values(outfit.equippedItems)
              .map((id) => getAvatarItemById(id)?.nameTh)
              .filter(Boolean);

            return (
              <div key={outfit.outfitId} className="as-outfit-card">
                <div className="as-outfit-main">
                  {editingId === outfit.outfitId ? (
                    <div className="as-outfit-rename-row">
                      <input
                        type="text"
                        value={editingText}
                        onChange={(e) => setEditingText(e.target.value)}
                        maxLength={36}
                        autoFocus
                      />
                      <button
                        type="button"
                        className="as-btn as-btn-xs as-btn-green"
                        onClick={() => commitEdit(outfit.outfitId)}
                      >
                        <Check size={13} /> บันทึกชื่อ
                      </button>
                    </div>
                  ) : (
                    <div className="as-outfit-title-row">
                      <strong>{outfit.name}</strong>
                      <span className="as-slot-tag">
                        {outfit.gender === 'female' ? '👧 หญิง' : '👦 ชาย'} • {wornNames.length} ชิ้น
                      </span>
                    </div>
                  )}

                  <div className="as-outfit-items-summary">
                    {wornNames.length > 0 ? wornNames.join(' • ') : 'ชุดพื้นฐาน'}
                  </div>
                </div>

                <div className="as-outfit-actions">
                  <button
                    type="button"
                    className="as-btn as-btn-xs as-btn-cyan"
                    onClick={() => onLoadOutfit(outfit.outfitId)}
                  >
                    <FolderOpen size={13} /> สวมใส่เซ็ตนี้
                  </button>
                  <button
                    type="button"
                    className="as-btn as-btn-xs as-btn-ghost"
                    onClick={() => startEdit(outfit)}
                    title="เปลี่ยนชื่อเซ็ตชุด"
                  >
                    <Edit3 size={13} /> เปลี่ยนชื่อ
                  </button>
                  <button
                    type="button"
                    className="as-btn as-btn-xs as-btn-danger"
                    onClick={() => onDeleteOutfit(outfit.outfitId)}
                    title="ลบเซ็ตชุดนี้"
                  >
                    <Trash2 size={13} /> ลบ
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
