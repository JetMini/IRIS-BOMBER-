import React from 'react';
import { Check, UserCheck } from 'lucide-react';
import { BASE_AVATARS } from '../data/characters';
import type { BaseAvatarDefinition } from '../types/avatar';

interface CharacterSelectorProps {
  activeAvatarId: string;
  onSelectAvatar: (avatar: BaseAvatarDefinition) => void;
  onGoToCustomize: () => void;
}

export const CharacterSelector: React.FC<CharacterSelectorProps> = ({
  activeAvatarId,
  onSelectAvatar,
  onGoToCustomize,
}) => {
  return (
    <div className="as-side-card">
      <div className="as-section-header">
        <h3>เลือกตัวละครพื้นฐาน (Base Avatar)</h3>
        <p>
          ตัวละครทั้งชายและหญิงใช้โครงกระดูกมาตรฐานเดียวกัน (<code>IRIS_HUMANOID_RIG_V1</code>)
          สามารถสลับใส่เสื้อผ้าและเครื่องประดับร่วมกันได้ทุกชิ้น
        </p>
      </div>

      <div className="as-char-list">
        {BASE_AVATARS.map((av) => {
          const selected = av.avatarId === activeAvatarId;
          return (
            <button
              key={av.avatarId}
              type="button"
              className={`as-char-option ${selected ? 'selected' : ''}`}
              onClick={() => onSelectAvatar(av)}
            >
              <div
                className="as-char-icon-orb"
                style={{
                  background: `radial-gradient(circle at 35% 30%, ${av.accentColor}, #1e1b4b)`,
                  borderColor: av.accentColor,
                }}
              >
                {av.gender === 'male' ? '👦' : '👧'}
              </div>

              <div className="as-char-info">
                <div className="as-char-title-row">
                  <strong>{av.nameTh}</strong>
                  {selected && (
                    <span className="as-tag-equipped">
                      <Check size={12} /> ใช้งานอยู่
                    </span>
                  )}
                </div>
                <span className="as-char-en">{av.nameEn}</span>
                <p>{av.descriptionTh}</p>
                <code className="as-asset-path">{av.modelPath}</code>
              </div>
            </button>
          );
        })}
      </div>

      <button type="button" className="as-btn as-btn-gold as-btn-full" onClick={onGoToCustomize}>
        <UserCheck size={18} /> ไปหน้าแต่งตัวเสื้อผ้า 10 ช่อง »
      </button>
    </div>
  );
};
