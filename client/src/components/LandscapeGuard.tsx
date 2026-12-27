import React, { useEffect, useState } from 'react';
import { Maximize2, Smartphone } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';

/**
 * Enforces Landscape-only orientation on mobile devices.
 * On desktop/PC (landscape viewport), this guard stays completely invisible.
 */
export const LandscapeGuard: React.FC = () => {
  const { language } = useLanguage();
  const [needsLandscape, setNeedsLandscape] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const checkOrientation = () => {
      const isPortrait = window.innerHeight > window.innerWidth;
      const isMobileWidth = window.innerWidth <= 768;
      setNeedsLandscape(isMobileWidth && isPortrait);
    };

    checkOrientation();
    window.addEventListener('resize', checkOrientation);
    window.addEventListener('orientationchange', checkOrientation);
    return () => {
      window.removeEventListener('resize', checkOrientation);
      window.removeEventListener('orientationchange', checkOrientation);
    };
  }, []);

  const requestLandscapeFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen?.();
      }
      const orientation = screen.orientation as unknown as {
        lock?: (mode: string) => Promise<void>;
      };
      await orientation?.lock?.('landscape');
    } catch {
      // Some iOS browsers require manual physical rotation
    }
  };

  if (!needsLandscape || dismissed) return null;

  return (
    <div className="landscape-guard-overlay">
      <div className="panel" style={{ padding: 28, maxWidth: 360, width: '90%', textAlign: 'center' }}>
        <div
          style={{
            width: 72,
            height: 72,
            margin: '0 auto 14px',
            borderRadius: '50%',
            background: 'linear-gradient(135deg, rgba(56,189,248,0.28), rgba(168,85,247,0.32))',
            border: '2px solid #38bdf8',
            display: 'grid',
            placeItems: 'center',
            animation: 'rotatePhoneHint 2.2s ease-in-out infinite',
          }}
        >
          <Smartphone size={36} color="#fde047" />
        </div>

        <h2 style={{ fontSize: '1.45rem', color: '#fde047', marginBottom: 8 }}>
          {language === 'th'
            ? 'กรุณาหมุนมือถือเป็นแนวนอน'
            : language === 'zh'
            ? '请横屏游玩'
            : 'Please Rotate to Landscape'}
        </h2>
        <p style={{ fontSize: '0.9rem', color: '#cbd5e1', lineHeight: 1.55, marginBottom: 18 }}>
          {language === 'th'
            ? 'IRIS BOMBER ออกแบบให้เล่นบนมือถือในแนวนอนเท่านั้น เพื่อการควบคุมที่ลื่นไหลและเห็นสนามประลองได้เต็มจอ'
            : language === 'zh'
            ? 'IRIS BOMBER 移动端仅支持横屏模式，请旋转您的手机以获得最佳操控体验'
            : 'IRIS BOMBER on mobile is locked to landscape mode for the best arena view and touch controls.'}
        </p>

        <button className="btn btn-gold" style={{ width: '100%' }} onClick={requestLandscapeFullscreen}>
          <Maximize2 size={18} />
          {language === 'th'
            ? 'เปิดเต็มจอแนวนอน'
            : language === 'zh'
            ? '进入横屏全屏'
            : 'Lock Landscape Fullscreen'}
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          style={{ marginTop: 10, width: '100%' }}
          onClick={() => setDismissed(true)}
        >
          {language === 'th' ? 'เล่นต่อในแนวตั้ง' : 'Continue in Portrait'}
        </button>
      </div>
    </div>
  );
};
