import React, { useState } from 'react';
import {
  COSMETIC_CATALOG,
  DEFAULT_COSMETICS,
  type CosmeticLoadout,
  type CosmeticSlot,
  type UserProfile,
} from '@iris-bomber/shared';
import { ArrowLeft, Check, RotateCcw, Save, Sparkles } from 'lucide-react';
import { soundManager } from '../audio/SoundManager';
import { CharacterPreviewCanvas } from '../game/CharacterPreviewCanvas';
import { useLanguage } from '../i18n/LanguageContext';
import { LanguageSwitcher } from './LanguageSwitcher';

interface CustomizeViewProps {
  profile: UserProfile;
  onSaveCosmetics: (cosmetics: CosmeticLoadout) => Promise<void> | void;
  onBack: () => void;
}

export const CustomizeView: React.FC<CustomizeViewProps> = ({
  profile,
  onSaveCosmetics,
  onBack,
}) => {
  const { t } = useLanguage();
  const [activeSlot, setActiveSlot] = useState<CosmeticSlot>('hat');
  const [draft, setDraft] = useState<CosmeticLoadout>({ ...profile.cosmetics });
  const [savedMsg, setSavedMsg] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  const slots: Array<{ id: CosmeticSlot; label: string }> = [
    { id: 'hat', label: t.slotHat },
    { id: 'glasses', label: t.slotGlasses },
    { id: 'clothing', label: t.slotClothing },
    { id: 'shoes', label: t.slotShoes },
    { id: 'accessory', label: t.slotAccessory },
    { id: 'bombSkin', label: t.slotBombSkin },
    { id: 'explosionSkin', label: t.slotExplosionSkin },
    { id: 'victoryEffect', label: t.slotVictoryEffect },
  ];

  const itemsForSlot = COSMETIC_CATALOG.filter((item) => item.slot === activeSlot);

  const handleSave = async () => {
    soundManager.playPowerUp();
    await onSaveCosmetics(draft);
    setSavedMsg(true);
    setTimeout(() => setSavedMsg(false), 2000);
  };

  return (
    <div className="page-shell">
      <div className="top-bar">
        <button className="btn btn-ghost btn-sm" onClick={() => { soundManager.playMenuClick(); onBack(); }}>
          <ArrowLeft size={16} /> {t.backToMenu}
        </button>
        <h2 style={{ fontSize: '1.8rem', color: '#fde047' }}>{t.customizeTitle}</h2>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <LanguageSwitcher />
          <button
            className="btn btn-ghost btn-sm"
            style={{ color: '#fca5a5', borderColor: 'rgba(239,68,68,0.4)' }}
            onClick={() => {
              soundManager.playMenuClick();
              setShowResetConfirm(true);
            }}
          >
            <RotateCcw size={16} /> รีเซ็ตตัวละคร
          </button>
          <button className="btn btn-green btn-sm" onClick={handleSave}>
            <Save size={16} /> {savedMsg ? t.saved : t.saveLoadout}
          </button>
        </div>
      </div>

      {showResetConfirm && (
        <div className="overlay-modal" style={{ position: 'fixed', zIndex: 9999 }}>
          <div className="panel" style={{ padding: 24, maxWidth: 380, width: '90%', textAlign: 'center' }}>
            <h3 style={{ color: '#fde047', fontSize: '1.25rem', marginBottom: 10 }}>
              ยืนยันการรีเซ็ตตัวละคร
            </h3>
            <p style={{ color: '#cbd5e1', fontSize: '0.95rem', marginBottom: 20 }}>
              คุณต้องการรีเซ็ตตัวละครและชุดแต่งกายกลับเป็นค่าเริ่มต้นใช่หรือไม่?
            </p>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
              <button
                className="btn btn-ghost btn-sm"
                style={{ flex: 1 }}
                onClick={() => {
                  soundManager.playMenuClick();
                  setShowResetConfirm(false);
                }}
              >
                ยกเลิก
              </button>
              <button
                className="btn btn-primary btn-sm"
                style={{ flex: 1, background: '#ef4444', borderColor: '#dc2626' }}
                onClick={async () => {
                  soundManager.playPowerUp();
                  const resetLoadout = { ...DEFAULT_COSMETICS };
                  setDraft(resetLoadout);
                  await onSaveCosmetics(resetLoadout);
                  setShowResetConfirm(false);
                  setSavedMsg(true);
                  setTimeout(() => setSavedMsg(false), 2000);
                }}
              >
                ตกลง
              </button>
            </div>
          </div>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '300px 1fr', gap: 18, alignItems: 'start' }}>
        {/* Live Preview Card */}
        <div className="panel" style={{ padding: 24, textAlign: 'center' }}>
          <div className="badge badge-gold" style={{ marginBottom: 10 }}>
            <Sparkles size={13} /> {t.livePreview}
          </div>
          <CharacterPreviewCanvas
            characterId={profile.selectedCharacterId}
            cosmetics={draft}
            size={220}
            animateWalk={true}
          />
          <p style={{ fontSize: '0.84rem', color: '#94a3b8', marginTop: 12 }}>
            {t.cosmeticsVisualNote}
          </p>
        </div>

        {/* Category Tabs + Item Grid */}
        <div className="panel" style={{ padding: 20 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 18 }}>
            {slots.map((slot) => (
              <button
                key={slot.id}
                className={`btn btn-sm ${activeSlot === slot.id ? 'btn-primary' : 'btn-ghost'}`}
                onClick={() => { soundManager.playMenuClick(); setActiveSlot(slot.id); }}
              >
                {slot.label}
              </button>
            ))}
          </div>

          <div className="grid-2">
            {itemsForSlot.map((item) => {
              const equipped = draft[activeSlot] === item.id;
              return (
                <button
                  key={item.id}
                  className={`card ${equipped ? 'selected' : ''}`}
                  style={{ textAlign: 'left', color: '#fff', display: 'flex', alignItems: 'center', gap: 14 }}
                  onClick={() => {
                    soundManager.playMenuClick();
                    setDraft((prev) => ({ ...prev, [activeSlot]: item.id }));
                  }}
                >
                  <div
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 12,
                      flexShrink: 0,
                      background: `linear-gradient(135deg, ${item.primaryColor}, ${item.accentColor})`,
                      border: '2px solid rgba(255,255,255,0.25)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {equipped && <Check size={20} color="#0f172a" />}
                  </div>
                  <div>
                    <div className="arcade-font" style={{ fontSize: '1rem', color: equipped ? '#fde047' : '#fff' }}>
                      {item.name}
                    </div>
                    <div style={{ fontSize: '0.8rem', color: '#94a3b8' }}>{item.description}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
