import React from 'react';
import { CHARACTERS, getCharacterById, type UserProfile } from '@iris-bomber/shared';
import { ArrowLeft, Eye, EyeOff, LogIn, LogOut, Trophy } from 'lucide-react';
import { soundManager } from '../audio/SoundManager';
import { HeroFramedPreview } from '../game/HeroFramedPreview';
import { useLanguage } from '../i18n/LanguageContext';
import type { HeroFrameId } from '../services/heroFrameSettings';
import { LanguageSwitcher } from './LanguageSwitcher';

interface ProfileViewProps {
  profile: UserProfile;
  heroFrame: HeroFrameId;
  onToggleProfilePublic: (isPublic: boolean) => void;
  onOpenAuth: () => void;
  onLogout: () => void;
  onBack: () => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  profile,
  heroFrame,
  onToggleProfilePublic,
  onOpenAuth,
  onLogout,
  onBack,
}) => {
  const { language, t } = useLanguage();
  const isPublic = profile.isProfilePublic !== false;
  const charDef = getCharacterById(profile.selectedCharacterId);
  const winRate =
    profile.stats.matchesPlayed > 0
      ? Math.round((profile.stats.wins / profile.stats.matchesPlayed) * 100)
      : 0;

  return (
    <div className="page-shell">
      <div className="top-bar">
        <button className="btn btn-ghost btn-sm" onClick={() => { soundManager.playMenuClick(); onBack(); }}>
          <ArrowLeft size={16} /> {t.backToMenu}
        </button>
        <h2 style={{ fontSize: '1.8rem', color: '#fde047' }}>{t.profileTitle}</h2>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <LanguageSwitcher />
          {profile.isGuest ? (
            <button className="btn btn-gold btn-sm" onClick={onOpenAuth}>
              <LogIn size={16} /> {t.login}
            </button>
          ) : (
            <button className="btn btn-danger btn-sm" onClick={onLogout}>
              <LogOut size={16} /> {t.logout}
            </button>
          )}
        </div>
      </div>

      <div className="panel" style={{ padding: 28, display: 'flex', flexDirection: 'column', gap: 22 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 24, flexWrap: 'wrap' }}>
          <HeroFramedPreview
            characterId={profile.selectedCharacterId}
            cosmetics={profile.cosmetics}
            frameSetting={heroFrame}
            width={150}
            animateWalk={true}
          />
          <div style={{ flex: 1, minWidth: 240 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <h3 style={{ fontSize: '1.8rem' }}>{profile.username}</h3>
              <span className={`badge ${profile.isGuest ? 'badge-gold' : 'badge-green'}`}>
                {profile.isGuest ? t.guestTrialMode : t.registeredAccount}
              </span>
              <span className={`badge ${isPublic ? 'badge-blue' : 'badge-red'}`}>
                {isPublic
                  ? language === 'th'
                    ? 'เปิดโชว์โปรไฟล์'
                    : language === 'zh'
                    ? '公开资料'
                    : 'Public'
                  : language === 'th'
                  ? 'ซ่อนโปรไฟล์ (ส่วนตัว)'
                  : language === 'zh'
                  ? '私密资料'
                  : 'Private'}
              </span>
            </div>
            <p style={{ color: '#94a3b8', marginTop: 6 }}>
              {t.activeFighter}: <b style={{ color: charDef.primaryColor }}>{charDef.name}</b> • {t.unlockedCharacters}: {profile.unlockedCharacters.length}/{CHARACTERS.length}
            </p>
            {profile.isGuest && (
              <p style={{ color: '#fde047', fontSize: '0.86rem', marginTop: 6 }}>
                {t.guestProgressNote}
              </p>
            )}

            {/* Public / Private Profile Privacy Toggle */}
            <div
              className="card"
              style={{
                marginTop: 14,
                padding: '12px 16px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                flexWrap: 'wrap',
              }}
            >
              <div>
                <div style={{ fontWeight: 800, fontSize: '0.96rem' }}>
                  {language === 'th'
                    ? 'ความเป็นส่วนตัวของโปรไฟล์'
                    : language === 'zh'
                    ? '个人资料隐私设置'
                    : 'Profile Visibility'}
                </div>
                <div style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
                  {isPublic
                    ? language === 'th'
                      ? 'ผู้เล่นอื่นสามารถกดดูข้อมูลสถิติของคุณได้'
                      : language === 'zh'
                      ? '其他玩家可以点击查看你的战绩数据'
                      : 'Other players can click to view your match statistics'
                    : language === 'th'
                    ? 'ปิดไม่ให้ผู้อื่นดูข้อมูลสถิติของคุณแล้ว'
                    : language === 'zh'
                    ? '已禁止其他玩家查看你的详细数据'
                    : 'Your detailed match statistics are hidden from other players'}
                </div>
              </div>
              <button
                className={`btn btn-sm ${isPublic ? 'btn-green' : 'btn-danger'}`}
                onClick={() => {
                  soundManager.playMenuClick();
                  onToggleProfilePublic(!isPublic);
                }}
              >
                {isPublic ? <Eye size={16} /> : <EyeOff size={16} />}
                {isPublic
                  ? language === 'th'
                    ? 'เปิดโชว์โปรไฟล์ (กดเพื่อปิด)'
                    : language === 'zh'
                    ? '已公开 (点击隐藏)'
                    : 'Public (Click to Hide)'
                  : language === 'th'
                  ? 'ปิดอยู่ (กดเพื่อเปิดโชว์)'
                  : language === 'zh'
                  ? '已隐藏 (点击公开)'
                  : 'Private (Click to Show)'}
              </button>
            </div>
          </div>
        </div>

        <div className="grid-4">
          <div className="card" style={{ textAlign: 'center' }}>
            <Trophy size={24} color="#facc15" style={{ marginBottom: 6 }} />
            <div className="arcade-font" style={{ fontSize: '1.8rem', color: '#fde047' }}>
              {profile.stats.wins}
            </div>
            <div style={{ fontSize: '0.82rem', color: '#94a3b8' }}>{t.totalWins} ({winRate}%)</div>
          </div>
          <div className="card" style={{ textAlign: 'center' }}>
            <div className="arcade-font" style={{ fontSize: '1.8rem', color: '#38bdf8' }}>
              {profile.stats.matchesPlayed}
            </div>
            <div style={{ fontSize: '0.82rem', color: '#94a3b8' }}>{t.matchesPlayed}</div>
          </div>
          <div className="card" style={{ textAlign: 'center' }}>
            <div className="arcade-font" style={{ fontSize: '1.8rem', color: '#fb7185' }}>
              {profile.stats.kills}
            </div>
            <div style={{ fontSize: '0.82rem', color: '#94a3b8' }}>{t.opponentsEliminated}</div>
          </div>
          <div className="card" style={{ textAlign: 'center' }}>
            <div className="arcade-font" style={{ fontSize: '1.8rem', color: '#4ade80' }}>
              {profile.stats.blocksDestroyed}
            </div>
            <div style={{ fontSize: '0.82rem', color: '#94a3b8' }}>{t.blocksDestroyed}</div>
          </div>
        </div>
      </div>
    </div>
  );
};
