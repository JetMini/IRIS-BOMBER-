import React, { useState } from 'react';
import {
  ALL_MAP_IDS,
  CHARACTERS,
  DEFAULT_COSMETICS,
  MAP_THEMES,
  type AIDifficulty,
  type GameMode,
  type MapId,
  type MapSelection,
  type MatchConfig,
  type MatchParticipantConfig,
  type TeamId,
  type UserProfile,
} from '@iris-bomber/shared';
import { ArrowLeft, Bot, Play, Shuffle, Swords, Users } from 'lucide-react';
import { soundManager } from '../audio/SoundManager';
import { getLocalPlayerEquippedForCharacter } from '../game/avatarSpriteRegistry';
import { useLanguage } from '../i18n/LanguageContext';
import { LanguageSwitcher } from './LanguageSwitcher';

interface SinglePlayerSetupProps {
  profile: UserProfile;
  onBack: () => void;
  onStartMatch: (config: MatchConfig, participants: MatchParticipantConfig[]) => void;
  onCreateOnlineRoom?: () => void;
}

export const SinglePlayerSetup: React.FC<SinglePlayerSetupProps> = ({
  profile,
  onBack,
  onStartMatch,
  onCreateOnlineRoom,
}) => {
  const { language, t } = useLanguage();
  const [mode, setMode] = useState<GameMode>('ffa_4');
  const [mapSelection, setMapSelection] = useState<MapSelection>('forest');
  const [aiDifficulty, setAiDifficulty] = useState<AIDifficulty>('normal');
  const [friendlyFire, setFriendlyFire] = useState(false);
  const [enableHearts, setEnableHearts] = useState(true);
  const [opposingTeam, setOpposingTeam] = useState<'green' | 'blue'>('green');

  const soloModes: Array<{ id: GameMode; label: string; desc: string; totalPlayers: number }> = [
    { id: 'ffa_4', label: t.modeFfa4Label, desc: t.modeFfa4Desc, totalPlayers: 4 },
    { id: 'ffa_8', label: t.modeFfa8Label, desc: t.modeFfa8Desc, totalPlayers: 8 },
  ];

  const teamModes: Array<{ id: GameMode; label: string; desc: string; totalPlayers: number }> = [
    { id: 'team_2v2', label: t.modeTeam2v2Label, desc: t.modeTeam2v2Desc, totalPlayers: 4 },
    { id: 'team_2x4', label: t.modeTeam2x4Label, desc: t.modeTeam2x4Desc, totalPlayers: 8 },
    { id: 'team_4v4', label: t.modeTeam4v4Label, desc: t.modeTeam4v4Desc, totalPlayers: 8 },
  ];

  const allModes = [...soloModes, ...teamModes];
  const selectedModeMeta = allModes.find((m) => m.id === mode) ?? soloModes[0];
  const isTeamMode = mode === 'team_2v2' || mode === 'team_2x4' || mode === 'team_4v4';

  const handleLaunch = () => {
    soundManager.playMenuClick();
    const resolvedMap: MapId =
      mapSelection === 'random'
        ? ALL_MAP_IDS[Math.floor(Math.random() * ALL_MAP_IDS.length)]
        : mapSelection;

    const totalPlayers = selectedModeMeta.totalPlayers;
    const effectiveBots = totalPlayers - 1;

    const participants: MatchParticipantConfig[] = [
      {
        id: profile.id,
        name: profile.username,
        characterId: profile.selectedCharacterId,
        team: isTeamMode ? 'red' : 'none',
        isBot: false,
        cosmetics: { ...profile.cosmetics },
        avatarEquipped: getLocalPlayerEquippedForCharacter(
          profile.id,
          profile.selectedCharacterId
        ),
      },
    ];

    const availableChars = CHARACTERS.filter((c) => c.id !== profile.selectedCharacterId);
    for (let i = 0; i < effectiveBots; i++) {
      const charDef = availableChars[i % availableChars.length];
      let team: TeamId = 'none';

      if (mode === 'team_2x4') {
        // 4 teams × 2 players: Red(2), Green(2), Blue(2), Yellow(2)
        const fourTeams: TeamId[] = ['red', 'green', 'blue', 'yellow'];
        const slotIndex = i + 1; // 0 is already 'red'
        team = fourTeams[Math.floor(slotIndex / 2) % 4];
      } else if (isTeamMode) {
        const half = totalPlayers / 2;
        const redCount = participants.filter((p) => p.team === 'red').length;
        team = redCount < half ? 'red' : opposingTeam;
      }

      participants.push({
        id: `bot_${i + 1}`,
        name: `${charDef.name} AI`,
        characterId: charDef.id,
        team,
        isBot: true,
        aiDifficulty,
        cosmetics: { ...DEFAULT_COSMETICS },
      });
    }

    onStartMatch(
      {
        mode,
        mapId: resolvedMap,
        maxPlayers: totalPlayers,
        botCount: effectiveBots,
        aiDifficulty,
        friendlyFire,
        enableHearts,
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
        <h2 style={{ fontSize: '1.8rem', color: '#fde047' }}>{t.spTitle}</h2>
        <LanguageSwitcher />
      </div>

      <div className="panel" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 22 }}>
        {/* Separated Game Modes: Solo vs Team Battle */}
        <div className="grid-2" style={{ gap: 18 }}>
          {/* Solo Modes */}
          <div>
            <h3 style={{ marginBottom: 10, color: '#38bdf8', display: 'flex', alignItems: 'center', gap: 8, fontSize: '1.05rem' }}>
              <Swords size={18} /> {t.soloSectionTitle}
            </h3>
            <div className="grid-2">
              {soloModes.map((m) => (
                <button
                  key={m.id}
                  className={`card ${mode === m.id ? 'selected' : ''}`}
                  style={{ textAlign: 'left', color: '#fff' }}
                  onClick={() => { soundManager.playMenuClick(); setMode(m.id); }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                    <span className="arcade-font" style={{ fontSize: '1rem', color: mode === m.id ? '#fde047' : '#fff' }}>
                      {m.label}
                    </span>
                    <span className="badge badge-blue">{m.totalPlayers}P</span>
                  </div>
                  <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>{m.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Team Battle Modes */}
          <div>
            <h3 style={{ marginBottom: 10, color: '#4ade80', display: 'flex', alignItems: 'center', gap: 8, fontSize: '1.05rem' }}>
              <Users size={18} /> {t.teamSectionTitle}
            </h3>
            <div className="grid-3">
              {teamModes.map((m) => (
                <button
                  key={m.id}
                  className={`card ${mode === m.id ? 'selected' : ''}`}
                  style={{ textAlign: 'left', color: '#fff', padding: 12 }}
                  onClick={() => { soundManager.playMenuClick(); setMode(m.id); }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 4, marginBottom: 4 }}>
                    <span className="arcade-font" style={{ fontSize: '0.9rem', color: mode === m.id ? '#fde047' : '#fff' }}>
                      {m.label}
                    </span>
                    <span className="badge badge-green">{m.totalPlayers}P</span>
                  </div>
                  <div style={{ fontSize: '0.74rem', color: '#94a3b8' }}>{m.desc}</div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Map Selector with Player Capacity Labels + 2 New XL 8-Player Arenas + Random */}
        <div>
          <h3 style={{ marginBottom: 10, color: '#cbd5e1' }}>{t.selectMap}</h3>
          <div className="grid-4">
            {ALL_MAP_IDS.map((id) => {
              const theme = MAP_THEMES[id];
              return (
                <button
                  key={id}
                  className={`card ${mapSelection === id ? 'selected' : ''}`}
                  style={{ textAlign: 'left', color: '#fff', position: 'relative' }}
                  onClick={() => { soundManager.playMenuClick(); setMapSelection(id); }}
                >
                  {theme.isLargeMap && (
                    <span
                      className="badge badge-gold"
                      style={{ position: 'absolute', top: 10, right: 10, fontSize: '0.68rem' }}
                    >
                      {t.xlBadge}
                    </span>
                  )}
                  <div
                    style={{
                      height: 44,
                      borderRadius: 10,
                      marginBottom: 8,
                      background: `linear-gradient(135deg, ${theme.palette.floorA}, ${theme.palette.wallTop})`,
                      border: `2px solid ${theme.palette.wallAccent}`,
                    }}
                  />
                  <div className="arcade-font" style={{ fontSize: '0.98rem', color: mapSelection === id ? '#fde047' : '#fff' }}>
                    {theme.name}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: 2 }}>{theme.subtitle}</div>
                  <div style={{ marginTop: 6 }}>
                    <span className={`badge ${theme.isLargeMap ? 'badge-yellow' : 'badge-blue'}`} style={{ fontSize: '0.7rem' }}>
                      <Users size={11} /> {theme.maxPlayersLabel}
                    </span>
                  </div>
                </button>
              );
            })}

            {/* Random Map Card */}
            <button
              className={`card ${mapSelection === 'random' ? 'selected' : ''}`}
              style={{ textAlign: 'left', color: '#fff' }}
              onClick={() => { soundManager.playMenuClick(); setMapSelection('random'); }}
            >
              <div
                style={{
                  height: 44,
                  borderRadius: 10,
                  marginBottom: 8,
                  background: 'linear-gradient(135deg, #6366f1, #ec4899, #facc15)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Shuffle size={22} color="#fff" />
              </div>
              <div className="arcade-font" style={{ fontSize: '0.98rem', color: mapSelection === 'random' ? '#fde047' : '#fff' }}>
                {t.randomMap}
              </div>
              <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: 2 }}>{t.surpriseArena}</div>
              <div style={{ marginTop: 6 }}>
                <span className="badge badge-gold" style={{ fontSize: '0.7rem' }}>
                  <Users size={11} /> 2–8 Players
                </span>
              </div>
            </button>
          </div>
        </div>

        {/* AI Difficulty & Match Rules */}
        <div className="grid-2">
          <div className="card">
            <div style={{ fontWeight: 800, marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
              <Bot size={16} color="#38bdf8" /> {t.aiDifficulty}
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              {([
                { id: 'easy', label: t.diffEasy },
                { id: 'normal', label: t.diffNormal },
                { id: 'hard', label: t.diffHard },
              ] as Array<{ id: AIDifficulty; label: string }>).map((d) => (
                <button
                  key={d.id}
                  className={`btn btn-sm ${aiDifficulty === d.id ? 'btn-cyan' : 'btn-ghost'}`}
                  style={{ flex: 1 }}
                  onClick={() => { soundManager.playMenuClick(); setAiDifficulty(d.id); }}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>

          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', fontWeight: 700 }}>
              <span>{t.enableHearts}</span>
              <input
                type="checkbox"
                checked={enableHearts}
                onChange={(e) => setEnableHearts(e.target.checked)}
              />
            </label>
            <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', fontWeight: 700 }}>
              <span>{t.friendlyFire}</span>
              <input
                type="checkbox"
                checked={friendlyFire}
                onChange={(e) => setFriendlyFire(e.target.checked)}
                disabled={!isTeamMode}
              />
            </label>
            {(mode === 'team_2v2' || mode === 'team_4v4') && (
              <div style={{ display: 'flex', gap: 6, marginTop: 2 }}>
                <button
                  type="button"
                  className={`btn btn-sm ${opposingTeam === 'green' ? 'btn-green' : 'btn-ghost'}`}
                  style={{ flex: 1, fontSize: '0.78rem' }}
                  onClick={() => { soundManager.playMenuClick(); setOpposingTeam('green'); }}
                >
                  {t.teamRedGreen}
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${opposingTeam === 'blue' ? 'btn-cyan' : 'btn-ghost'}`}
                  style={{ flex: 1, fontSize: '0.78rem' }}
                  onClick={() => { soundManager.playMenuClick(); setOpposingTeam('blue'); }}
                >
                  {t.teamRedBlue}
                </button>
              </div>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          {onCreateOnlineRoom ? (
            <button
              type="button"
              className="btn btn-cyan"
              onClick={() => {
                soundManager.playMenuClick();
                onCreateOnlineRoom();
              }}
            >
              🌐 {language === 'th' ? 'สร้างห้องออนไลน์ (ชวนเพื่อน)' : language === 'zh' ? '创建在线房间 (邀请好友)' : 'Create Online Room (Invite Friends)'}
            </button>
          ) : (
            <div />
          )}
          <button className="btn btn-gold" style={{ fontSize: '1.15rem', padding: '14px 36px' }} onClick={handleLaunch}>
            <Play size={20} /> {t.startBattle} ({selectedModeMeta.totalPlayers}P)
          </button>
        </div>
      </div>
    </div>
  );
};
