import React, { useEffect, useState } from 'react';
import {
  ALL_MAP_IDS,
  CHARACTERS,
  DEFAULT_COSMETICS,
  getRankTier,
  type GameMode,
  type LeaderboardEntry,
  type MatchConfig,
  type MatchParticipantConfig,
  type TeamId,
  type UserProfile,
} from '@iris-bomber/shared';
import { ArrowLeft, Award, Crown, Flame, Play, Trophy, Users } from 'lucide-react';
import { soundManager } from '../audio/SoundManager';
import { CharacterPreviewCanvas } from '../game/CharacterPreviewCanvas';
import { getLocalPlayerEquippedForCharacter } from '../game/avatarSpriteRegistry';
import { useLanguage } from '../i18n/LanguageContext';
import { fetchLeaderboard } from '../services/api';
import { LanguageSwitcher } from './LanguageSwitcher';
import { PlayerProfileModal } from './PlayerProfileModal';

interface RankedViewProps {
  profile: UserProfile;
  onStartRankedMatch: (config: MatchConfig, participants: MatchParticipantConfig[]) => void;
  onBack: () => void;
}

export const RankedView: React.FC<RankedViewProps> = ({
  profile,
  onStartRankedMatch,
  onBack,
}) => {
  const { language, t } = useLanguage();
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [selectedTopPlayer, setSelectedTopPlayer] = useState<LeaderboardEntry | null>(null);
  const [rankedMode, setRankedMode] = useState<'ffa_4' | 'ffa_8' | 'team_2v2'>('ffa_4');

  const myRp = profile.stats.rankPoints ?? 1000;
  const myTier = getRankTier(myRp);

  useEffect(() => {
    fetchLeaderboard()
      .then((list) => setLeaderboard(list))
      .catch(() => setLeaderboard([]));
  }, []);

  const titleText =
    language === 'th'
      ? 'โหมดลงแรงค์ & 5 อันดับสูงสุด'
      : language === 'zh'
      ? '排位赛 & 巅峰前5强'
      : 'Ranked Mode & Top 5 Leaderboard';

  const startRanked = () => {
    soundManager.playMenuClick();
    const mapId = ALL_MAP_IDS[Math.floor(Math.random() * ALL_MAP_IDS.length)];
    const totalPlayers = rankedMode === 'ffa_8' ? 8 : 4;
    const isTeam = rankedMode === 'team_2v2';
    const others = CHARACTERS.filter((c) => c.id !== profile.selectedCharacterId);

    const participants: MatchParticipantConfig[] = [
      {
        id: profile.id,
        name: profile.username,
        characterId: profile.selectedCharacterId,
        team: isTeam ? 'red' : 'none',
        isBot: false,
        cosmetics: { ...profile.cosmetics },
        avatarEquipped: getLocalPlayerEquippedForCharacter(
          profile.id,
          profile.selectedCharacterId
        ),
      },
    ];

    for (let i = 0; i < totalPlayers - 1; i++) {
      const ch = others[i % others.length];
      let team: TeamId = 'none';
      if (isTeam) {
        team = i === 0 ? 'red' : 'green';
      }
      participants.push({
        id: `ranked_bot_${i + 1}`,
        name: `${ch.name} [Rank]`,
        characterId: ch.id,
        team,
        isBot: true,
        aiDifficulty: 'hard',
        cosmetics: { ...DEFAULT_COSMETICS },
      });
    }

    onStartRankedMatch(
      {
        mode: rankedMode as GameMode,
        mapId,
        maxPlayers: totalPlayers,
        botCount: totalPlayers - 1,
        aiDifficulty: 'hard',
        friendlyFire: false,
        enableHearts: false,
        matchDurationSeconds: 180,
      },
      participants
    );
  };

  return (
    <div className="page-shell">
      <div className="top-bar">
        <button className="btn btn-ghost btn-sm" onClick={() => { soundManager.playMenuClick(); onBack(); }}>
          <ArrowLeft size={16} /> {t.backToMenu}
        </button>
        <h2 style={{ fontSize: '1.8rem', color: '#fde047' }}>{titleText}</h2>
        <LanguageSwitcher />
      </div>

      <div className="grid-2" style={{ alignItems: 'start', gap: 20 }}>
        {/* Left: Player's Rank Card & Matchmaking Launch */}
        <div className="panel" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap' }}>
            <CharacterPreviewCanvas
              characterId={profile.selectedCharacterId}
              cosmetics={profile.cosmetics}
              size={120}
              animateWalk={false}
            />
            <div>
              <div className="badge badge-gold" style={{ marginBottom: 6 }}>
                <Award size={14} /> {myTier.name}
              </div>
              <h3 style={{ fontSize: '1.5rem' }}>{profile.username}</h3>
              <div className="arcade-font" style={{ fontSize: '1.35rem', color: myTier.color }}>
                {myRp} RP
              </div>
              <div style={{ fontSize: '0.82rem', color: '#94a3b8', marginTop: 2 }}>
                {language === 'th'
                  ? 'ชนะ +35 RP • แพ้ -10 RP • คู่แข่งระดับ Hard'
                  : language === 'zh'
                  ? '胜利 +35 RP • 失败 -10 RP • 困难级对手'
                  : 'Win +35 RP • Loss -10 RP • Hard Competitive Tier'}
              </div>
            </div>
          </div>

          <div>
            <div style={{ fontWeight: 800, marginBottom: 8, color: '#cbd5e1' }}>
              {language === 'th' ? 'เลือกโหมดลงแรงค์' : language === 'zh' ? '选择排位模式' : 'Select Ranked Queue'}
            </div>
            <div className="grid-3">
              {([
                { id: 'ffa_4', label: language === 'th' ? 'เดี่ยว 4 คน' : language === 'zh' ? '单人 4人' : 'Solo 4P' },
                { id: 'ffa_8', label: language === 'th' ? 'เดี่ยว 8 คน' : language === 'zh' ? '单人 8人' : 'Solo 8P' },
                { id: 'team_2v2', label: language === 'th' ? 'ทีม 2v2' : language === 'zh' ? '团队 2v2' : 'Team 2v2' },
              ] as const).map((m) => (
                <button
                  key={m.id}
                  className={`btn btn-sm ${rankedMode === m.id ? 'btn-gold' : 'btn-ghost'}`}
                  onClick={() => {
                    soundManager.playMenuClick();
                    setRankedMode(m.id);
                  }}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <button className="btn btn-gold" style={{ fontSize: '1.15rem', padding: '14px 24px' }} onClick={startRanked}>
            <Play size={20} />
            {language === 'th'
              ? 'เริ่มลงแรงค์ทันที!'
              : language === 'zh'
              ? '立即开始排位赛！'
              : 'ENTER RANKED MATCH'}
          </button>
        </div>

        {/* Right: Top 5 Highest-Stat Player Profiles Leaderboard */}
        <div className="panel" style={{ padding: 24 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
            <h3 style={{ fontSize: '1.25rem', color: '#fde047', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Trophy size={20} color="#facc15" />
              {language === 'th'
                ? '5 อันดับผู้เล่นสถิติสูงสุด (Top 5)'
                : language === 'zh'
                ? '最高战绩前 5 名玩家 (Top 5)'
                : 'Top 5 Highest-Stat Players'}
            </h3>
            <span className="badge badge-blue">
              <Users size={12} /> Season 1
            </span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {leaderboard.map((entry) => {
              const tierInfo = getRankTier(entry.rankPoints);
              return (
                <button
                  key={entry.id}
                  className={`card ${entry.rank === 1 ? 'selected' : ''}`}
                  style={{
                    padding: '10px 14px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    color: '#fff',
                    textAlign: 'left',
                  }}
                  onClick={() => {
                    soundManager.playMenuClick();
                    setSelectedTopPlayer(entry);
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div
                      className="arcade-font"
                      style={{
                        width: 30,
                        fontSize: '1.15rem',
                        color: entry.rank === 1 ? '#facc15' : entry.rank === 2 ? '#e2e8f0' : entry.rank === 3 ? '#fb923c' : '#94a3b8',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 2,
                      }}
                    >
                      {entry.rank === 1 ? <Crown size={18} color="#facc15" /> : `#${entry.rank}`}
                    </div>
                    <CharacterPreviewCanvas characterId={entry.characterId} size={46} animateWalk={false} />
                    <div>
                      <div style={{ fontWeight: 800, fontSize: '0.98rem' }}>{entry.username}</div>
                      <div style={{ fontSize: '0.76rem', color: tierInfo.color, fontWeight: 700 }}>
                        {entry.tier} • {entry.wins} {t.wins} ({entry.winRate}%)
                      </div>
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div className="arcade-font" style={{ color: '#fde047', fontSize: '1.05rem' }}>
                      {entry.rankPoints} RP
                    </div>
                    <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>
                      <Flame size={11} style={{ verticalAlign: 'middle' }} /> {entry.kills} KOs
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Inspect Top 5 Player Profile Modal (respects player's Public/Private setting) */}
      {selectedTopPlayer && (
        <PlayerProfileModal
          player={{
            id: selectedTopPlayer.id,
            username: selectedTopPlayer.username,
            characterId: selectedTopPlayer.characterId,
            rank: selectedTopPlayer.rank,
            rankPoints: selectedTopPlayer.rankPoints,
            wins: selectedTopPlayer.wins,
            matchesPlayed: selectedTopPlayer.matchesPlayed,
            kills: selectedTopPlayer.kills,
            winRate: selectedTopPlayer.winRate,
            isProfilePublic: selectedTopPlayer.isProfilePublic !== false,
          }}
          onClose={() => setSelectedTopPlayer(null)}
        />
      )}
    </div>
  );
};
