import React, { useState } from 'react';
import { ArrowLeft, Gauge, Globe, Moon, Sun, Volume2, VolumeX } from 'lucide-react';
import { soundManager } from '../audio/SoundManager';
import { useLanguage } from '../i18n/LanguageContext';
import { SUPPORTED_LANGUAGES } from '../i18n/translations';
import {
  applyPerformanceSettings,
  getPerformanceSettings,
  type GraphicsQuality,
  type PerformanceSettings,
} from '../services/performanceSettings';
import {
  applyUiTheme,
  getSavedUiTheme,
  type UiThemeId,
} from '../services/themeSettings';
import { LanguageSwitcher } from './LanguageSwitcher';

interface SettingsViewProps {
  onBack: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({ onBack }) => {
  const { language, setLanguage, t } = useLanguage();
  const [uiTheme, setUiTheme] = useState<UiThemeId>(() => getSavedUiTheme());
  const [perf, setPerf] = useState<PerformanceSettings>(() => getPerformanceSettings());
  const [soundEnabled, setSoundEnabled] = useState(soundManager.enabled);
  const [volume, setVolume] = useState(Math.round(soundManager.volume * 100));

  const handleSelectQuality = (quality: GraphicsQuality) => {
    soundManager.playMenuClick();
    const next: PerformanceSettings = { ...perf, quality };
    setPerf(next);
    applyPerformanceSettings(next);
  };

  const handleSelectFps = (fpsLimit: 0 | 30 | 60) => {
    soundManager.playMenuClick();
    const next: PerformanceSettings = { ...perf, fpsLimit };
    setPerf(next);
    applyPerformanceSettings(next);
  };

  const handleSelectTheme = (next: UiThemeId) => {
    soundManager.playMenuClick();
    setUiTheme(next);
    applyUiTheme(next);
  };

  const toggleSound = () => {
    const next = !soundEnabled;
    soundManager.enabled = next;
    setSoundEnabled(next);
    if (next) soundManager.playMenuClick();
  };

  const handleVolumeChange = (val: number) => {
    setVolume(val);
    soundManager.volume = val / 100;
  };

  return (
    <div className="page-shell">
      <div className="top-bar">
        <button className="btn btn-ghost btn-sm" onClick={() => { soundManager.playMenuClick(); onBack(); }}>
          <ArrowLeft size={16} /> {t.backToMenu}
        </button>
        <h2 style={{ fontSize: '1.8rem', color: '#fde047' }}>{t.settingsTitle}</h2>
        <LanguageSwitcher />
      </div>

      <div className="panel" style={{ padding: 26, maxWidth: 660, width: '100%', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 20 }}>
        {/* 3-Language Selector */}
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, fontSize: '1.05rem', marginBottom: 4 }}>
            <Globe size={18} color="#38bdf8" /> {t.languageTitle}
          </div>
          <div style={{ fontSize: '0.84rem', color: '#94a3b8', marginBottom: 12 }}>
            {t.languageDesc}
          </div>
          <div className="grid-3">
            {SUPPORTED_LANGUAGES.map((lang) => (
              <button
                key={lang.code}
                className={`btn btn-sm ${language === lang.code ? 'btn-gold' : 'btn-ghost'}`}
                onClick={() => {
                  soundManager.playMenuClick();
                  setLanguage(lang.code);
                }}
              >
                {lang.shortLabel} • {lang.nativeName}
              </button>
            ))}
          </div>
        </div>

        {/* UI Theme Switcher: Classic Dark Cyber RGB vs Bright Arcade Sky */}
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, fontSize: '1.05rem', marginBottom: 4 }}>
            <Sun size={18} color="#facc15" />
            {language === 'th'
              ? 'ธีมสีและความสว่าง UI (สลับได้ทันที)'
              : language === 'zh'
              ? '界面主题与亮度 (即时切换)'
              : 'UI Theme & Brightness'}
          </div>
          <div style={{ fontSize: '0.84rem', color: '#94a3b8', marginBottom: 12 }}>
            {language === 'th'
              ? 'ทดลองธีมสว่างสดใสได้เลย หรือกดกลับมาใช้ธีมมืด Cyber เดิมได้ตลอดเวลา'
              : language === 'zh'
              ? '可随时在经典赛博暗色与明亮清爽街机蓝之间自由切换'
              : 'Try the Bright Arcade Sky theme or switch back to Classic Cyber Dark anytime.'}
          </div>
          <div className="grid-2">
            <button
              className={`btn btn-sm ${uiTheme === 'dark' ? 'btn-gold' : 'btn-ghost'}`}
              onClick={() => handleSelectTheme('dark')}
            >
              <Moon size={16} />
              {language === 'th'
                ? 'ธีมมืด Cyber RGB (อันเดิม)'
                : language === 'zh'
                ? '赛博暗色 RGB (原版)'
                : 'Cyber Dark RGB (Original)'}
            </button>
            <button
              className={`btn btn-sm ${uiTheme === 'bright' ? 'btn-gold' : 'btn-ghost'}`}
              onClick={() => handleSelectTheme('bright')}
            >
              <Sun size={16} />
              {language === 'th'
                ? 'ธีมสว่างสดใส Arcade Sky (ใหม่)'
                : language === 'zh'
                ? '明亮街机天空蓝 (新版)'
                : 'Bright Arcade Sky (New)'}
            </button>
          </div>
        </div>

        {/* Performance, Low-RAM & FPS Limiter */}
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, fontSize: '1.05rem', marginBottom: 4 }}>
            <Gauge size={18} color="#4ade80" />
            {language === 'th'
              ? 'ประสิทธิภาพ & ประหยัดแรม (Performance / Low-RAM)'
              : language === 'zh'
              ? '性能与低内存模式 (Performance)'
              : 'Performance & Low-RAM Mode'}
          </div>
          <div style={{ fontSize: '0.84rem', color: '#94a3b8', marginBottom: 12 }}>
            {language === 'th'
              ? 'ปรับลดเอฟเฟกต์แสงเงาและพาร์ติเคิลเพื่อให้กินแรมน้อยลงและเล่นลื่นขึ้นทุกเครื่อง'
              : language === 'zh'
              ? '降低背景特效与粒子数量，大幅减少内存占用并提升流畅度'
              : 'Reduce background blurs, particles, and frame rate to save RAM & CPU.'}
          </div>

          <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#cbd5e1', marginBottom: 6 }}>
            {language === 'th' ? 'ระดับกราฟิก:' : language === 'zh' ? '画质模式:' : 'Graphics Quality:'}
          </div>
          <div className="grid-3" style={{ marginBottom: 12 }}>
            <button
              className={`btn btn-sm ${perf.quality === 'lite' ? 'btn-green' : 'btn-ghost'}`}
              onClick={() => handleSelectQuality('lite')}
            >
              {language === 'th' ? 'ประหยัดแรมสุด (Lite)' : language === 'zh' ? '极速省内存' : 'Lite (Low RAM)'}
            </button>
            <button
              className={`btn btn-sm ${perf.quality === 'balanced' ? 'btn-gold' : 'btn-ghost'}`}
              onClick={() => handleSelectQuality('balanced')}
            >
              {language === 'th' ? 'สมดุล ลื่นไหล (แนะนำ)' : language === 'zh' ? '均衡流畅 (推荐)' : 'Balanced (Rec.)'}
            </button>
            <button
              className={`btn btn-sm ${perf.quality === 'high' ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => handleSelectQuality('high')}
            >
              {language === 'th' ? 'จัดเต็ม RGB (High)' : language === 'zh' ? '全特效 RGB' : 'High (Full RGB)'}
            </button>
          </div>

          <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#cbd5e1', marginBottom: 6 }}>
            {language === 'th' ? 'จำกัดเฟรมเรต (FPS):' : language === 'zh' ? '帧率限制 (FPS):' : 'Frame Rate Limit:'}
          </div>
          <div className="grid-3">
            <button
              className={`btn btn-sm ${perf.fpsLimit === 30 ? 'btn-green' : 'btn-ghost'}`}
              onClick={() => handleSelectFps(30)}
            >
              30 FPS ({language === 'th' ? 'ประหยัดไฟ' : 'Eco'})
            </button>
            <button
              className={`btn btn-sm ${perf.fpsLimit === 60 ? 'btn-gold' : 'btn-ghost'}`}
              onClick={() => handleSelectFps(60)}
            >
              60 FPS ({language === 'th' ? 'มาตรฐาน' : 'Standard'})
            </button>
            <button
              className={`btn btn-sm ${perf.fpsLimit === 0 ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => handleSelectFps(0)}
            >
              {language === 'th' ? 'ไม่จำกัด (Max Hz)' : 'Uncapped'}
            </button>
          </div>
        </div>

        {/* Sound Effects Toggle */}
        <div className="card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <div>
            <div style={{ fontWeight: 800, fontSize: '1.05rem' }}>{t.sfxTitle}</div>
            <div style={{ fontSize: '0.84rem', color: '#94a3b8' }}>
              {t.sfxDesc}
            </div>
          </div>
          <button className={`btn btn-sm ${soundEnabled ? 'btn-green' : 'btn-ghost'}`} onClick={toggleSound}>
            {soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
            {soundEnabled ? t.enabled : t.muted}
          </button>
        </div>

        {/* Volume Slider */}
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8, fontWeight: 800 }}>
            <span>{t.masterVolume}</span>
            <span style={{ color: '#fde047' }}>{volume}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={volume}
            onChange={(e) => handleVolumeChange(Number(e.target.value))}
            style={{ width: '100%', padding: 0 }}
          />
          <div style={{ marginTop: 12, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button className="btn btn-ghost btn-sm" onClick={() => soundManager.playExplosion()}>
              {t.testExplosion}
            </button>
            <button className="btn btn-ghost btn-sm" onClick={() => soundManager.playPowerUp()}>
              {t.testPowerUp}
            </button>
            <button className="btn btn-ghost btn-sm" onClick={() => soundManager.playVictory()}>
              {t.testVictory}
            </button>
          </div>
        </div>

        {/* Controls */}
        <div className="card">
          <h3 style={{ marginBottom: 10, color: '#38bdf8' }}>{t.controlsTitle}</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, fontSize: '0.9rem' }}>
            <div><b>{t.moveKeys}</b></div>
            <div style={{ color: '#fde047' }}>WASD / Arrow Keys</div>
            <div><b>{t.placeBombKey}</b></div>
            <div style={{ color: '#fde047' }}>Spacebar</div>
            <div><b>{t.remoteKey}</b></div>
            <div style={{ color: '#fde047' }}>E / Shift</div>
            <div><b>{t.pauseKey}</b></div>
            <div style={{ color: '#fde047' }}>Escape</div>
          </div>
        </div>
      </div>
    </div>
  );
};
