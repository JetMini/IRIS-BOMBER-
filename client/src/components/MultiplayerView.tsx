import React, { useEffect, useState } from 'react';
import {
  ALL_MAP_IDS,
  MAP_THEMES,
  type AIDifficulty,
  type GameMode,
  type MapSelection,
  type RoomInfo,
  type UserProfile,
} from '@iris-bomber/shared';
import {
  ArrowLeft,
  Check,
  Copy,
  Crown,
  KeyRound,
  Lock,
  Play,
  PlusCircle,
  RefreshCw,
  Users,
} from 'lucide-react';
import { soundManager } from '../audio/SoundManager';
import { getLocalAvatarSummaryForRoom } from '../avatar-studio/services/onlineAvatarSync';
import { useLanguage } from '../i18n/LanguageContext';
import { multiplayerService } from '../services/multiplayer';
import { LanguageSwitcher } from './LanguageSwitcher';

interface MultiplayerViewProps {
  profile: UserProfile;
  initialTab?: 'browse' | 'create' | 'join';
  currentRoom: RoomInfo | null;
  onRoomChange: (room: RoomInfo | null) => void;
  onBack: () => void;
}

export const MultiplayerView: React.FC<MultiplayerViewProps> = ({
  profile,
  initialTab = 'browse',
  currentRoom,
  onRoomChange,
  onBack,
}) => {
  const { t } = useLanguage();
  const [tab, setTab] = useState<'browse' | 'create' | 'join'>(initialTab);
  const [rooms, setRooms] = useState<RoomInfo[]>([]);
  const [lanUrls, setLanUrls] = useState<string[]>([]);
  const [copiedLan, setCopiedLan] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  // Create room form
  const [roomName, setRoomName] = useState(`${profile.username}'s Arena`);
  const [mode, setMode] = useState<GameMode>('ffa_4');
  const [mapSelection, setMapSelection] = useState<MapSelection>('random');
  const [password, setPassword] = useState('');
  const [fillWithBots, setFillWithBots] = useState(true);
  const [aiDifficulty, setAiDifficulty] = useState<AIDifficulty>('normal');
  const [friendlyFire, setFriendlyFire] = useState(false);
  const [enableHearts, setEnableHearts] = useState(true);

  // Join room form
  const [joinCode, setJoinCode] = useState('');
  const [joinPassword, setJoinPassword] = useState('');

  useEffect(() => {
    const offList = multiplayerService.onRoomsList((list) => setRooms(list));
    const offRoom = multiplayerService.onRoomUpdated((updated) => onRoomChange(updated));
    multiplayerService.requestRoomList();
    fetch('/api/lan-info')
      .then((r) => r.json())
      .then((d: { urls?: string[] }) => {
        if (Array.isArray(d.urls)) setLanUrls(d.urls);
      })
      .catch(() => {});
    return () => {
      offList();
      offRoom();
    };
  }, [onRoomChange]);

  const copyLanUrl = () => {
    const url = lanUrls[0] || window.location.origin;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedLan(true);
    setTimeout(() => setCopiedLan(false), 1800);
  };

  const mySocketId = multiplayerService.getSocketId();
  const isHost = currentRoom?.hostId === mySocketId;
  const meInRoom = currentRoom?.players.find((p) => p.id === mySocketId);
  const isTeamMode =
    currentRoom?.mode === 'team_2v2' ||
    currentRoom?.mode === 'team_2x4' ||
    currentRoom?.mode === 'team_4v4';

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    soundManager.playMenuClick();
    const res = await multiplayerService.createRoom({
      roomName,
      mode,
      mapSelection,
      password,
      fillWithBots,
      aiDifficulty,
      friendlyFire,
      enableHearts,
      player: {
        name: profile.username,
        characterId: profile.selectedCharacterId,
        cosmetics: profile.cosmetics,
        avatarStudioSummary: getLocalAvatarSummaryForRoom(
          profile.id,
          profile.selectedCharacterId
        ),
      },
    });
    if (res.ok) {
      onRoomChange(res.room);
    } else {
      setError(res.error);
    }
  };

  const handleJoinRoom = async (roomIdOrCode: string, pwd = '') => {
    setError(null);
    soundManager.playMenuClick();
    const res = await multiplayerService.joinRoom({
      roomIdOrCode,
      password: pwd,
      player: {
        name: profile.username,
        characterId: profile.selectedCharacterId,
        cosmetics: profile.cosmetics,
        avatarStudioSummary: getLocalAvatarSummaryForRoom(
          profile.id,
          profile.selectedCharacterId
        ),
      },
    });
    if (res.ok) {
      onRoomChange(res.room);
    } else {
      setError(res.error);
    }
  };

  const handleLeaveRoom = () => {
    soundManager.playMenuClick();
    multiplayerService.leaveRoom();
    onRoomChange(null);
  };

  const handleStartMatch = async () => {
    setError(null);
    soundManager.playMenuClick();
    const res = await multiplayerService.startMatch();
    if (!res.ok) {
      setError(res.error);
    }
  };

  const copyInviteCode = () => {
    if (!currentRoom) return;
    navigator.clipboard?.writeText(currentRoom.code).catch(() => {});
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  // Active Room Lobby View
  if (currentRoom) {
    return (
      <div className="page-shell">
        <div className="top-bar">
          <button className="btn btn-danger btn-sm" onClick={handleLeaveRoom}>
            <ArrowLeft size={16} /> {t.leaveRoom}
          </button>
          <div style={{ textAlign: 'center' }}>
            <h2 style={{ fontSize: '1.7rem', color: '#fde047' }}>{currentRoom.name}</h2>
            <div style={{ fontSize: '0.85rem', color: '#94a3b8' }}>
              {currentRoom.players.length} / {currentRoom.maxPlayers} {t.playersLabel} • {currentRoom.mode.toUpperCase()}
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <LanguageSwitcher />
            <button className="btn btn-cyan btn-sm" onClick={copyInviteCode}>
              <Copy size={15} /> {copiedCode ? t.copied : `${t.codeLabel}: ${currentRoom.code}`}
            </button>
          </div>
        </div>

        {error && (
          <div style={{ marginBottom: 14, padding: '10px 14px', borderRadius: 12, background: 'rgba(239,68,68,0.2)', color: '#fca5a5', fontWeight: 700 }}>
            {error}
          </div>
        )}

        {/* LAN Invite Banner inside Lobby */}
        {lanUrls.length > 0 && (
          <div
            className="panel"
            style={{
              padding: '10px 16px',
              marginBottom: 14,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 10,
            }}
          >
            <div style={{ fontSize: '0.88rem', color: '#cbd5e1' }}>
              🌐 <b style={{ color: '#4ade80' }}>LAN Wi-Fi Play:</b> ให้เพื่อนในวงแลนเดียวกันเปิด{' '}
              <code style={{ color: '#fde047', fontWeight: 800 }}>{lanUrls[0]}</code> แล้วใส่รหัสห้อง{' '}
              <b style={{ color: '#38bdf8' }}>{currentRoom.code}</b>
            </div>
            <button className="btn btn-green btn-sm" onClick={copyLanUrl}>
              <Copy size={14} /> {copiedLan ? t.copied : 'Copy LAN Link'}
            </button>
          </div>
        )}

        <div className="grid-2">
          {/* Player Roster */}
          <div className="panel" style={{ padding: 20 }}>
            <h3 style={{ marginBottom: 12, color: '#cbd5e1', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Users size={18} color="#38bdf8" /> {t.lobbyPlayers}
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {currentRoom.players.map((p) => (
                <div
                  key={p.id}
                  className="card"
                  style={{ padding: '12px 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    {p.isHost && <Crown size={16} color="#facc15" />}
                    <span style={{ fontWeight: 800 }}>{p.name}</span>
                    {p.avatarStudioSummary && (
                      <span
                        className="badge badge-blue"
                        title="ชุดแฟชั่น 3D จาก Avatar Studio"
                        style={{ textTransform: 'none', fontSize: '0.72rem' }}
                      >
                        {p.avatarStudioSummary.gender === 'female' ? '👧 3D หญิง' : '👦 3D ชาย'} •{' '}
                        {p.avatarStudioSummary.equippedCount} ชิ้น
                      </span>
                    )}
                    {isTeamMode && (
                      <span
                        className={`badge ${
                          p.team === 'red'
                            ? 'badge-red'
                            : p.team === 'green'
                            ? 'badge-green'
                            : 'badge-blue'
                        }`}
                      >
                        {p.team === 'red' ? t.redTeam : p.team === 'green' ? t.greenTeam : t.blueTeam}
                      </span>
                    )}
                  </div>
                  <span className={`badge ${p.ready ? 'badge-green' : 'badge-gold'}`}>
                    {p.ready ? t.readyStatus : t.waitingStatus}
                  </span>
                </div>
              ))}
            </div>

            {isTeamMode && (
              <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
                <button
                  className={`btn btn-sm ${meInRoom?.team === 'red' ? 'btn-danger' : 'btn-ghost'}`}
                  style={{ flex: 1 }}
                  onClick={() => multiplayerService.switchTeam('red')}
                >
                  {t.redTeam}
                </button>
                <button
                  className={`btn btn-sm ${meInRoom?.team === 'green' ? 'btn-green' : 'btn-ghost'}`}
                  style={{ flex: 1 }}
                  onClick={() => multiplayerService.switchTeam('green')}
                >
                  {t.greenTeam}
                </button>
                <button
                  className={`btn btn-sm ${meInRoom?.team === 'blue' ? 'btn-cyan' : 'btn-ghost'}`}
                  style={{ flex: 1 }}
                  onClick={() => multiplayerService.switchTeam('blue')}
                >
                  {t.blueTeam}
                </button>
              </div>
            )}
          </div>

          {/* Match Settings & Start */}
          <div className="panel" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <h3 style={{ color: '#cbd5e1' }}>{t.roomConfig}</h3>

            <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: '0.85rem', color: '#94a3b8' }}>
              {t.gameMode}
              <select
                value={currentRoom.mode}
                disabled={!isHost}
                onChange={(e) =>
                  multiplayerService.updateRoomSettings({ mode: e.target.value as GameMode })
                }
              >
                <option value="ffa_4">{t.modeFfa4Label}</option>
                <option value="ffa_8">{t.modeFfa8Label}</option>
                <option value="team_2v2">{t.modeTeam2v2Label}</option>
                <option value="team_2x4">{t.modeTeam2x4Label}</option>
                <option value="team_4v4">{t.modeTeam4v4Label}</option>
              </select>
            </label>

            <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: '0.85rem', color: '#94a3b8' }}>
              {t.arenaMap}
              <select
                value={currentRoom.mapSelection}
                disabled={!isHost}
                onChange={(e) =>
                  multiplayerService.updateRoomSettings({ mapSelection: e.target.value as MapSelection })
                }
              >
                <option value="random">{t.randomMap} (2–8P)</option>
                {ALL_MAP_IDS.map((id) => (
                  <option key={id} value={id}>
                    {MAP_THEMES[id].name} ({MAP_THEMES[id].maxPlayersLabel})
                  </option>
                ))}
              </select>
            </label>

            <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontWeight: 700 }}>
              <span>{t.fillWithBots}</span>
              <input
                type="checkbox"
                checked={currentRoom.fillWithBots}
                disabled={!isHost}
                onChange={(e) =>
                  multiplayerService.updateRoomSettings({ fillWithBots: e.target.checked })
                }
              />
            </label>

            <div style={{ marginTop: 'auto', display: 'flex', gap: 10 }}>
              {!isHost && (
                <button
                  className={`btn ${meInRoom?.ready ? 'btn-ghost' : 'btn-green'}`}
                  style={{ flex: 1 }}
                  onClick={() => {
                    soundManager.playMenuClick();
                    multiplayerService.toggleReady();
                  }}
                >
                  <Check size={18} /> {meInRoom?.ready ? t.unready : t.readyUp}
                </button>
              )}
              {isHost && (
                <button className="btn btn-gold" style={{ flex: 1 }} onClick={handleStartMatch}>
                  <Play size={18} /> {t.startOnlineMatch}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Room Browser / Create / Join View
  return (
    <div className="page-shell">
      <div className="top-bar">
        <button className="btn btn-ghost btn-sm" onClick={() => { soundManager.playMenuClick(); onBack(); }}>
          <ArrowLeft size={16} /> {t.backToMenu}
        </button>
        <h2 style={{ fontSize: '1.8rem', color: '#fde047' }}>{t.onlineMultiplayer}</h2>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <LanguageSwitcher />
          <button className="btn btn-ghost btn-sm" onClick={() => multiplayerService.requestRoomList()}>
            <RefreshCw size={15} /> {t.refresh}
          </button>
        </div>
      </div>

      {/* LAN Play Banner on Multiplayer Browser */}
      {lanUrls.length > 0 && (
        <div
          className="panel"
          style={{
            padding: '10px 16px',
            marginBottom: 14,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          <div style={{ fontSize: '0.88rem', color: '#cbd5e1' }}>
            🌐 <b style={{ color: '#4ade80' }}>เล่นในวง LAN กับเพื่อน:</b> ส่งลิงก์{' '}
            <code style={{ color: '#fde047', fontWeight: 800 }}>{lanUrls[0]}</code> ให้เพื่อนเปิดในเบราว์เซอร์ (PC หรือ มือถือ ใน Wi-Fi เดียวกัน)
          </div>
          <button className="btn btn-green btn-sm" onClick={copyLanUrl}>
            <Copy size={14} /> {copiedLan ? t.copied : 'Copy LAN Link'}
          </button>
        </div>
      )}

      <div style={{ display: 'flex', gap: 10, marginBottom: 16, flexWrap: 'wrap' }}>
        <button
          className={`btn btn-sm ${tab === 'browse' ? 'btn-primary' : 'btn-ghost'}`}
          onClick={() => { soundManager.playMenuClick(); setTab('browse'); setError(null); }}
        >
          <Users size={15} /> {t.roomList} ({rooms.length})
        </button>
        <button
          className={`btn btn-sm ${tab === 'create' ? 'btn-primary' : 'btn-ghost'}`}
          onClick={() => { soundManager.playMenuClick(); setTab('create'); setError(null); }}
        >
          <PlusCircle size={15} /> {t.createRoom}
        </button>
        <button
          className={`btn btn-sm ${tab === 'join' ? 'btn-primary' : 'btn-ghost'}`}
          onClick={() => { soundManager.playMenuClick(); setTab('join'); setError(null); }}
        >
          <KeyRound size={15} /> {t.joinByCode}
        </button>
      </div>

      {error && (
        <div style={{ marginBottom: 14, padding: '10px 14px', borderRadius: 12, background: 'rgba(239,68,68,0.2)', color: '#fca5a5', fontWeight: 700 }}>
          {error}
        </div>
      )}

      {tab === 'browse' && (
        <div className="panel" style={{ padding: 20 }}>
          {rooms.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px 20px', color: '#94a3b8' }}>
              <p style={{ marginBottom: 14 }}>{t.noActiveRooms}</p>
              <button className="btn btn-gold" onClick={() => setTab('create')}>
                <PlusCircle size={18} /> {t.createRoom}
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {rooms.map((r) => (
                <div
                  key={r.id}
                  className="card"
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      {r.isPrivate && <Lock size={14} color="#facc15" />}
                      <span className="arcade-font" style={{ fontSize: '1.1rem' }}>{r.name}</span>
                      <span className="badge badge-gold">{r.code}</span>
                      <span className="badge badge-blue">{r.mode}</span>
                    </div>
                    <div style={{ fontSize: '0.82rem', color: '#94a3b8', marginTop: 4 }}>
                      {t.playersLabel}: {r.players.length}/{r.maxPlayers} • {t.mapLabel}: {r.mapSelection} • {t.statusLabel}: {r.status}
                    </div>
                  </div>
                  <button
                    className="btn btn-cyan btn-sm"
                    disabled={r.status === 'in_game' || r.players.length >= r.maxPlayers}
                    onClick={() => {
                      if (r.isPrivate) {
                        setJoinCode(r.code);
                        setTab('join');
                      } else {
                        handleJoinRoom(r.id);
                      }
                    }}
                  >
                    {r.isPrivate ? t.enterPassword : t.joinRoom}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'create' && (
        <form className="panel" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 16 }} onSubmit={handleCreateRoom}>
          <div className="grid-2">
            <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: '0.88rem', color: '#cbd5e1' }}>
              {t.roomName}
              <input value={roomName} onChange={(e) => setRoomName(e.target.value)} required />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: '0.88rem', color: '#cbd5e1' }}>
              {t.privatePassword}
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t.leaveBlankPublic}
              />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: '0.88rem', color: '#cbd5e1' }}>
              {t.gameMode}
              <select value={mode} onChange={(e) => setMode(e.target.value as GameMode)}>
                <option value="ffa_4">{t.modeFfa4Label}</option>
                <option value="ffa_8">{t.modeFfa8Label}</option>
                <option value="team_2v2">{t.modeTeam2v2Label}</option>
                <option value="team_2x4">{t.modeTeam2x4Label}</option>
                <option value="team_4v4">{t.modeTeam4v4Label}</option>
              </select>
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: '0.88rem', color: '#cbd5e1' }}>
              {t.arenaMap}
              <select value={mapSelection} onChange={(e) => setMapSelection(e.target.value as MapSelection)}>
                <option value="random">{t.randomMap} (2–8P)</option>
                {ALL_MAP_IDS.map((id) => (
                  <option key={id} value={id}>
                    {MAP_THEMES[id].name} ({MAP_THEMES[id].maxPlayersLabel})
                  </option>
                ))}
              </select>
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: '0.88rem', color: '#cbd5e1' }}>
              {t.aiBackfillDiff}
              <select value={aiDifficulty} onChange={(e) => setAiDifficulty(e.target.value as AIDifficulty)}>
                <option value="easy">{t.diffEasy}</option>
                <option value="normal">{t.diffNormal}</option>
                <option value="hard">{t.diffHard}</option>
              </select>
            </label>
            <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 8 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
                <input type="checkbox" checked={fillWithBots} onChange={(e) => setFillWithBots(e.target.checked)} />
                {t.fillWithBots}
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
                <input type="checkbox" checked={enableHearts} onChange={(e) => setEnableHearts(e.target.checked)} />
                {t.enableHearts}
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
                <input type="checkbox" checked={friendlyFire} onChange={(e) => setFriendlyFire(e.target.checked)} />
                {t.friendlyFire}
              </label>
            </div>
          </div>

          <button className="btn btn-gold" type="submit" style={{ alignSelf: 'flex-end' }}>
            <PlusCircle size={18} /> {t.createAndEnterLobby}
          </button>
        </form>
      )}

      {tab === 'join' && (
        <form
          className="panel"
          style={{ padding: 24, maxWidth: 480, display: 'flex', flexDirection: 'column', gap: 14 }}
          onSubmit={(e) => {
            e.preventDefault();
            handleJoinRoom(joinCode, joinPassword);
          }}
        >
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: '0.88rem', color: '#cbd5e1' }}>
            {t.inviteRoomCode}
            <input
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder="e.g. X7K9P2"
              required
            />
          </label>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: '0.88rem', color: '#cbd5e1' }}>
            {t.roomPasswordOptional}
            <input
              type="password"
              value={joinPassword}
              onChange={(e) => setJoinPassword(e.target.value)}
              placeholder={t.optionalPlaceholder}
            />
          </label>
          <button className="btn btn-cyan" type="submit">
            <KeyRound size={18} /> {t.joinRoom}
          </button>
        </form>
      )}
    </div>
  );
};
