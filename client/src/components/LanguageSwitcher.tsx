import React, { useState } from 'react';
import { Check, ChevronDown, Globe, X } from 'lucide-react';
import { soundManager } from '../audio/SoundManager';
import { useLanguage } from '../i18n/LanguageContext';
import { SUPPORTED_LANGUAGES } from '../i18n/translations';

/**
 * Compact Language Mode button that opens a clean 3-language selector modal:
 * 1. ไทย (Thai)
 * 2. อังกฤษ (English)
 * 3. จีน (Chinese)
 */
export const LanguageSwitcher: React.FC = () => {
  const { language, setLanguage, t } = useLanguage();
  const [open, setOpen] = useState(false);

  const current =
    SUPPORTED_LANGUAGES.find((l) => l.code === language) ?? SUPPORTED_LANGUAGES[0];

  return (
    <>
      <button
        type="button"
        className="btn btn-ghost btn-sm"
        style={{ gap: 6, padding: '6px 12px' }}
        onClick={() => {
          soundManager.playMenuClick();
          setOpen(true);
        }}
      >
        <Globe size={15} color="#38bdf8" />
        <span>{current.nativeName}</span>
        <ChevronDown size={14} color="#94a3b8" />
      </button>

      {open && (
        <div
          className="overlay-modal"
          style={{ position: 'fixed', zIndex: 100 }}
          onClick={() => setOpen(false)}
        >
          <div
            className="panel"
            style={{
              padding: 24,
              maxWidth: 360,
              width: '100%',
              position: 'relative',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ position: 'absolute', top: 14, right: 14, padding: 6 }}
              onClick={() => {
                soundManager.playMenuClick();
                setOpen(false);
              }}
              aria-label="Close"
            >
              <X size={16} />
            </button>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
              <Globe size={20} color="#38bdf8" />
              <h3 style={{ fontSize: '1.3rem', color: '#fde047' }}>{t.languageTitle}</h3>
            </div>
            <p style={{ fontSize: '0.84rem', color: '#94a3b8', marginBottom: 16 }}>
              {t.languageDesc}
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {SUPPORTED_LANGUAGES.map((lang, idx) => {
                const active = lang.code === language;
                return (
                  <button
                    key={lang.code}
                    type="button"
                    className={`card ${active ? 'selected' : ''}`}
                    style={{
                      padding: '12px 16px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      color: '#fff',
                      textAlign: 'left',
                    }}
                    onClick={() => {
                      soundManager.playPowerUp();
                      setLanguage(lang.code);
                      setOpen(false);
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <span
                        className={`badge ${active ? 'badge-gold' : 'badge-blue'}`}
                        style={{ minWidth: 36, justifyContent: 'center' }}
                      >
                        {idx + 1}. {lang.shortLabel}
                      </span>
                      <div>
                        <div className="arcade-font" style={{ fontSize: '1.05rem', color: active ? '#fde047' : '#fff' }}>
                          {lang.nativeName}
                        </div>
                        <div style={{ fontSize: '0.76rem', color: '#94a3b8' }}>
                          {lang.subLabel}
                        </div>
                      </div>
                    </div>
                    {active && <Check size={18} color="#facc15" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
