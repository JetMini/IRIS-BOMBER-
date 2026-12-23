import React from 'react';
import { getCharacterById, getRankTier } from '@iris-bomber/shared';
import { Lock, Trophy, X } from 'lucide-react';
import { HeroFramedPreview } from '../game/HeroFramedPreview';
import { useLanguage } from '../i18n/LanguageContext';

export interface InspectablePlayerProfile {
  id: string;
  username: string;
  characterId: string;
  rank?: number;
  rankPoints: number;
  wins: number;
  matchesPlayed: number;
  kills: number;
  winRate: number;
  isProfilePublic: boolean;
}

interface PlayerProfileModalProps {
  player: InspectablePlayerProfile;
  onClose: () => void;
}

export const PlayerProfileModal: React.FC<PlayerProfileModalProps> = ({
  player,
  onClose,
}) => {
  const { language, t } = useLanguage();
  const tier = getRankTier(player.rankPoints);
  const charDef = getCharacterById(player.characterId);

  return (
    <div
      className="overlay-modal"
      style={{ position: 'fixed', zIndex: 120 }}
      onClick={onClose}
    >
      <div
        className="panel"
        style={{
          padding: 24,
          maxWidth: 420,
          width: '100%',
          textAlign: 'center',
          position: 'relative',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          className="btn btn-ghost btn-sm"
          style={{ position: 'absolute', top: 14, right: 14, padding: 6 }}
          onClick={onClose}
          aria-label="Close"
        >
          <X size={16} />
        </button>

        <div className="badge badge-gold" style={{ marginBottom: 10 }}>
          <Trophy size={13} />
          {player.rank ? `Rank #${player.rank} • ` : ''}
          {tier.name}
        </div>

        <HeroFramedPreview
          characterId={player.characterId}
          frameSetting="auto"
          width={145}
          animateWalk={true}
        />

        <h3 style={{ fontSize: '1.55rem', marginTop: 8 }}>{player.username}</h3>
        <div style={{ fontSize: '0.84rem', color: charDef.primaryColor, fontWeight: 700, marginBottom: 4 }}>
          {charDef.name} — {charDef.title}
        </div>
        <div className="arcade-font" style={{ fontSize: '1.25rem', color: '#fde047', marginBottom: 14 }}>
          {player.rankPoints.toLocaleString()} RP
        </div>

        {player.isProfilePublic ? (
          <div className="grid-3">
            <div className="card" style={{ padding: 10 }}>
              <div className="arcade-font" style={{ fontSize: '1.2rem', color: '#4ade80' }}>
                {player.wins}
              </div>
              <div style={{ fontSize: '0.74rem', color: '#94a3b8' }}>{t.wins}</div>
            </div>
            <div className="card" style={{ padding: 10 }}>
              <div className="arcade-font" style={{ fontSize: '1.2rem', color: '#38bdf8' }}>
                {player.winRate}%
              </div>
              <div style={{ fontSize: '0.74rem', color: '#94a3b8' }}>Win Rate</div>
            </div>
            <div className="card" style={{ padding: 10 }}>
              <div className="arcade-font" style={{ fontSize: '1.2rem', color: '#fb7185' }}>
                {player.kills}
              </div>
              <div style={{ fontSize: '0.74rem', color: '#94a3b8' }}>KOs</div>
            </div>
          </div>
        ) : (
          <div
            className="card"
            style={{
              padding: 16,
              background: 'rgba(15, 23, 42, 0.78)',
              borderColor: 'rgba(244, 63, 94, 0.5)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <Lock size={24} color="#fb7185" />
            <div style={{ fontWeight: 800, color: '#fda4af', fontSize: '0.95rem' }}>
              {language === 'th'
                ? 'โปรไฟล์นี้ตั้งค่าเป็นส่วนตัว'
                : language === 'zh'
                ? '该玩家已隐藏个人资料'
                : 'Private Profile'}
            </div>
            <div style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
              {language === 'th'
                ? 'ผู้เล่นปิดไม่ให้ผู้อื่นดูข้อมูลสถิติการแข่งขัน'
                : language === 'zh'
                ? '玩家已关闭公开战绩展示'
                : 'This player has hidden their detailed match statistics.'}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
