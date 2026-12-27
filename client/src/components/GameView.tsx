import React, { useEffect, useRef, useState } from 'react';
import {
  GameEngine,
  MAP_THEMES,
  POWERUP_DEFS,
  type GameState,
  type MatchConfig,
  type MatchParticipantConfig,
  type MatchResult,
  type PlayerInput,
} from '@iris-bomber/shared';
import {
  Bomb,
  Clock,
  Flame,
  Heart,
  Home,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import { soundManager } from '../audio/SoundManager';
import { CanvasRenderer } from '../game/CanvasRenderer';
import { useLanguage } from '../i18n/LanguageContext';
import { getPerformanceSettings } from '../services/performanceSettings';
import { LanguageSwitcher } from './LanguageSwitcher';
import { VictoryChampionStage } from './VictoryChampionStage';

interface GameViewProps {
  /** Local Single-Player match setup (null if online multiplayer) */
  localMatch?: {
    config: MatchConfig;
    participants: MatchParticipantConfig[];
    localPlayerId: string;
  };
  /** Online Multiplayer state driven by authoritative server */
  onlineState?: GameState | null;
  onlineLocalPlayerId?: string;
  onOnlineInput?: (input: PlayerInput) => void;
  onOnlineRematch?: () => void;
  onMatchFinished?: (result: MatchResult, localPlayerId: string) => void;
  onExit: () => void;
}

export const GameView: React.FC<GameViewProps> = ({
  localMatch,
  onlineState,
  onlineLocalPlayerId,
  onOnlineInput,
  onOnlineRematch,
  onMatchFinished,
  onExit,
}) => {
  const { language, t } = useLanguage();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<CanvasRenderer>(new CanvasRenderer());
  const engineRef = useRef<GameEngine | null>(null);
  const inputRef = useRef<PlayerInput>({
    up: false,
    down: false,
    left: false,
    right: false,
    placeBomb: false,
    detonateRemote: false,
  });
  const queuedPlaceBombRef = useRef(false);
  const queuedDetonateRef = useRef(false);
  const reportedResultRef = useRef(false);
  const onlineStateRef = useRef<GameState | null>(onlineState ?? null);
  const lastHudSyncRef = useRef<number>(0);

  const [hudState, setHudState] = useState<GameState | null>(onlineState ?? null);
  const [rematchCounter, setRematchCounter] = useState(0);
  const [previewVictoryDemo, setPreviewVictoryDemo] = useState(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('demoVictory') === '1';
  });
  const [startCountdown, setStartCountdown] = useState(10);
  const startCountdownRef = useRef(10);

  useEffect(() => {
    startCountdownRef.current = startCountdown;
    if (startCountdown <= 0) return;
    const timer = setTimeout(() => setStartCountdown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [startCountdown]);

  const [showTouchPad, setShowTouchPad] = useState(() => {
    if (typeof window === 'undefined') return false;
    return (
      'ontouchstart' in window ||
      navigator.maxTouchPoints > 0 ||
      window.matchMedia('(pointer: coarse)').matches
    );
  });

  const setTouchDirection = (dir: 'up' | 'down' | 'left' | 'right', active: boolean) => {
    inputRef.current[dir] = active;
    if (isOnline && onOnlineInput) {
      onOnlineInput({ ...inputRef.current });
    }
  };

  const triggerTouchBomb = () => {
    inputRef.current.placeBomb = true;
    queuedPlaceBombRef.current = true;
    if (isOnline && onOnlineInput) {
      onOnlineInput({ ...inputRef.current });
    }
    setTimeout(() => {
      inputRef.current.placeBomb = false;
      if (isOnline && onOnlineInput) {
        onOnlineInput({ ...inputRef.current });
      }
    }, 60);
  };

  const triggerTouchRemote = () => {
    inputRef.current.detonateRemote = true;
    queuedDetonateRef.current = true;
    if (isOnline && onOnlineInput) {
      onOnlineInput({ ...inputRef.current });
    }
    setTimeout(() => {
      inputRef.current.detonateRemote = false;
      if (isOnline && onOnlineInput) {
        onOnlineInput({ ...inputRef.current });
      }
    }, 60);
  };

  const isOnline = !localMatch;
  const localPlayerId = localMatch ? localMatch.localPlayerId : onlineLocalPlayerId ?? '';

  // Initialize local GameEngine for single-player / local practice
  useEffect(() => {
    if (!localMatch) return;
    reportedResultRef.current = false;
    rendererRef.current.reset();
    const engine = new GameEngine(
      { ...localMatch.config, seed: Date.now() },
      localMatch.participants
    );
    engineRef.current = engine;
    setHudState({ ...engine.state });
  }, [localMatch, rematchCounter]);

  // Keyboard controls (WASD + Arrow Keys, Space = Bomb, E/Shift = Remote Detonate, Esc = Pause)
  useEffect(() => {
    const handleKey = (e: KeyboardEvent, down: boolean) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      const inp = inputRef.current;
      switch (e.code) {
        case 'KeyW':
        case 'ArrowUp':
          inp.up = down;
          break;
        case 'KeyS':
        case 'ArrowDown':
          inp.down = down;
          break;
        case 'KeyA':
        case 'ArrowLeft':
          inp.left = down;
          break;
        case 'KeyD':
        case 'ArrowRight':
          inp.right = down;
          break;
        case 'Space':
          inp.placeBomb = down;
          if (down && !e.repeat) queuedPlaceBombRef.current = true;
          break;
        case 'KeyE':
        case 'ShiftLeft':
        case 'ShiftRight':
          inp.detonateRemote = down;
          if (down && !e.repeat) queuedDetonateRef.current = true;
          break;
        case 'Escape':
          if (down && engineRef.current && engineRef.current.state.status !== 'finished') {
            const nextPaused = engineRef.current.state.status !== 'paused';
            engineRef.current.setPaused(nextPaused);
            setHudState({ ...engineRef.current.state });
          }
          break;
      }

      if (isOnline && onOnlineInput) {
        onOnlineInput({ ...inp });
      }
    };

    const onDown = (e: KeyboardEvent) => handleKey(e, true);
    const onUp = (e: KeyboardEvent) => handleKey(e, false);
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, [isOnline, onOnlineInput]);

  // Sync online authoritative snapshots into ref, throttled HUD, & audio/particles
  useEffect(() => {
    if (!isOnline || !onlineState) return;
    onlineStateRef.current = onlineState;

    const now = performance.now();
    if (
      onlineState.status !== 'playing' ||
      now - lastHudSyncRef.current >= 160
    ) {
      lastHudSyncRef.current = now;
      setHudState(onlineState);
    }

    if (onlineState.events && onlineState.events.length > 0) {
      soundManager.handleGameEvents(onlineState.events);
      const canvas = canvasRef.current;
      if (canvas) {
        const ts = Math.min(canvas.width / onlineState.cols, canvas.height / onlineState.rows);
        rendererRef.current.spawnEvents(onlineState.events, ts);
      }
    }
    if (onlineState.status === 'finished' && onlineState.result && !reportedResultRef.current) {
      reportedResultRef.current = true;
      onMatchFinished?.(onlineState.result, localPlayerId);
    }
  }, [isOnline, onlineState, localPlayerId, onMatchFinished]);

  // Smooth animation loop (supports 30/60/Uncapped FPS limit, never torn down on online snapshots)
  useEffect(() => {
    let animId = 0;
    let lastSim = performance.now();
    let lastRender = 0;
    let hudTimer = 0;

    const frame = (now: number) => {
      if (document.hidden) {
        lastSim = now;
        animId = requestAnimationFrame(frame);
        return;
      }

      const dt = Math.min(0.05, (now - lastSim) / 1000);
      lastSim = now;

      const fpsLimit = getPerformanceSettings().fpsLimit;
      const minRenderInterval = fpsLimit === 30 ? 1000 / 31 : fpsLimit === 60 ? 1000 / 62 : 0;
      const shouldDraw = minRenderInterval === 0 || now - lastRender >= minRenderInterval;

      const canvas = canvasRef.current;
      const ctx = shouldDraw ? canvas?.getContext('2d') : null;

      if (!isOnline && engineRef.current && startCountdownRef.current <= 0) {
        const engine = engineRef.current;
        const stepInput: PlayerInput = {
          ...inputRef.current,
          placeBomb: inputRef.current.placeBomb || queuedPlaceBombRef.current,
          detonateRemote: inputRef.current.detonateRemote || queuedDetonateRef.current,
        };
        queuedPlaceBombRef.current = false;
        queuedDetonateRef.current = false;
        engine.setPlayerInput(localPlayerId, stepInput);
        const events = engine.step(dt);

        if (events.length > 0) {
          soundManager.handleGameEvents(events);
          if (canvas) {
            const ts = Math.min(canvas.width / engine.state.cols, canvas.height / engine.state.rows);
            rendererRef.current.spawnEvents(events, ts);
          }
        }

        const me = engine.state.players.find((p) => p.id === localPlayerId);
        if (me && !me.alive && engine.state.status !== 'finished') {
          engine.state.status = 'finished';
          const topBot =
            engine.state.players.find((p) => p.id !== localPlayerId && p.alive) ??
            engine.state.players.find((p) => p.id !== localPlayerId);
          engine.state.result = {
            winnerId: topBot?.id ?? null,
            winnerName: topBot?.name ?? 'BOT',
            winningTeam: topBot?.team ?? 'none',
            isDraw: false,
            rankings: [],
            durationSeconds: Math.round(engine.state.elapsedSeconds ?? 0),
          };
        }

        if (engine.state.status === 'finished' && engine.state.result && !reportedResultRef.current) {
          reportedResultRef.current = true;
          onMatchFinished?.(engine.state.result, localPlayerId);
          setHudState({ ...engine.state });
        }

        hudTimer += dt;
        if (hudTimer >= 0.2) {
          hudTimer = 0;
          setHudState({ ...engine.state });
        }

        if (shouldDraw && ctx) {
          const renderDt = lastRender > 0 ? Math.min(0.08, (now - lastRender) / 1000) : dt;
          lastRender = now;
          rendererRef.current.render(ctx, engine.state, renderDt, localPlayerId);
        }
      } else if (isOnline && onlineStateRef.current && shouldDraw && ctx) {
        const renderDt = lastRender > 0 ? Math.min(0.08, (now - lastRender) / 1000) : dt;
        lastRender = now;
        rendererRef.current.render(ctx, onlineStateRef.current, renderDt, localPlayerId);
      }

      animId = requestAnimationFrame(frame);
    };

    animId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(animId);
  }, [isOnline, localPlayerId, onMatchFinished]);

  const togglePause = () => {
    if (!engineRef.current) return;
    (document.activeElement as HTMLElement | null)?.blur();
    soundManager.playMenuClick();
    const nextPaused = engineRef.current.state.status !== 'paused';
    engineRef.current.setPaused(nextPaused);
    setHudState({ ...engineRef.current.state });
  };

  const handleRematch = () => {
    (document.activeElement as HTMLElement | null)?.blur();
    soundManager.playMenuClick();
    setPreviewVictoryDemo(false);
    if (isOnline) {
      onOnlineRematch?.();
    } else {
      setRematchCounter((c) => c + 1);
    }
  };

  const state = hudState;
  const localPlayer = state?.players.find((p) => p.id === localPlayerId);
  const aliveCount = state ? state.players.filter((p) => p.alive).length : 0;
  const mapTheme = state ? MAP_THEMES[state.mapId] : MAP_THEMES.forest;

  const formatTime = (secs: number) => {
    const s = Math.max(0, Math.ceil(secs));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${m}:${rem.toString().padStart(2, '0')}`;
  };

  return (
    <div className="page-shell" style={{ maxWidth: 1260 }}>
      {/* Top Match HUD Bar */}
      <div className="panel" style={{ padding: '12px 18px', marginBottom: 14, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <span className="arcade-font" style={{ fontSize: '1.25rem', color: '#fde047' }}>
            {mapTheme.name}
          </span>
          <span className="badge badge-gold">
            <Users size={13} /> {aliveCount} / {state?.players.length ?? 0} {t.alive}
          </span>
          <span className={`badge ${state?.suddenDeathActive ? 'badge-red' : 'badge-green'}`}>
            <Clock size={13} /> {formatTime(state?.remainingSeconds ?? 180)}
          </span>
          {state?.suddenDeathActive && (
            <span
              className="badge badge-red"
              style={{
                background: 'linear-gradient(135deg, #dc2626, #ea580c)',
                color: '#fff',
                fontWeight: 900,
                boxShadow: '0 0 14px rgba(239, 68, 68, 0.75)',
              }}
            >
              ⚠{' '}
              {language === 'th'
                ? 'SUDDEN DEATH • บีบวง!'
                : language === 'zh'
                ? '决胜缩圈!'
                : 'SUDDEN DEATH!'}
            </span>
          )}
        </div>

        {/* Local Player Power-up Indicators */}
        {localPlayer && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span className="badge" style={{ background: 'rgba(250, 204, 21, 0.18)', color: '#fde047' }}>
              <Bomb size={13} /> {localPlayer.maxBombs - localPlayer.activeBombs}/{localPlayer.maxBombs}
            </span>
            <span className="badge" style={{ background: 'rgba(251, 146, 60, 0.18)', color: '#fb923c' }}>
              <Flame size={13} /> Range {localPlayer.maxFireTimer > 0 ? 'MAX' : localPlayer.fireRange}
            </span>
            <span className="badge" style={{ background: 'rgba(56, 189, 248, 0.18)', color: '#38bdf8' }}>
              <Zap size={13} /> Spd {localPlayer.speed.toFixed(1)}
            </span>
            {localPlayer.canKick && (
              <span className="badge" style={{ background: 'rgba(167, 139, 250, 0.2)', color: '#c4b5fd' }}>
                Kick
              </span>
            )}
            {localPlayer.hasRemoteBomb && (
              <span className="badge" style={{ background: 'rgba(244, 114, 182, 0.2)', color: '#f9a8d4' }}>
                Remote [E]
              </span>
            )}
            {localPlayer.shieldTimer > 0 && (
              <span className="badge" style={{ background: 'rgba(45, 212, 191, 0.25)', color: '#5eead4' }}>
                <Shield size={13} /> {Math.ceil(localPlayer.shieldTimer)}s
              </span>
            )}
            {state?.enableHearts && (
              <span className="badge badge-red">
                <Heart size={13} /> {localPlayer.hearts}
              </span>
            )}
          </div>
        )}

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            className={`btn btn-sm ${showTouchPad ? 'btn-cyan' : 'btn-ghost'}`}
            onClick={() => {
              soundManager.playMenuClick();
              setShowTouchPad((v) => !v);
            }}
            title="Toggle On-Screen Touch Gamepad"
          >
            🎮
          </button>
          <LanguageSwitcher />
          {!isOnline && (
            <button className="btn btn-ghost btn-sm" onClick={togglePause}>
              {state?.status === 'paused' ? <Play size={16} /> : <Pause size={16} />}
              {state?.status === 'paused' ? t.resume : t.pause}
            </button>
          )}
          <button
            className="btn btn-danger btn-sm"
            onClick={() => {
              soundManager.playMenuClick();
              onExit();
            }}
          >
            <Home size={16} /> {t.exit}
          </button>
        </div>
      </div>

      {/* Main Arena + Sidebar Roster */}
      <div className="game-layout">
        {/* Player Roster Sidebar */}
        <div className="panel" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <h3 style={{ fontSize: '0.95rem', color: '#94a3b8', textTransform: 'uppercase' }}>
            {t.fighters}
          </h3>
          {state?.players.map((p) => (
            <div
              key={p.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '8px 10px',
                borderRadius: 12,
                background: p.alive ? 'rgba(30, 41, 82, 0.85)' : 'rgba(15, 23, 42, 0.45)',
                opacity: p.alive ? 1 : 0.48,
                border:
                  p.team === 'red'
                    ? '2px solid rgba(239,68,68,0.85)'
                    : p.team === 'green'
                    ? '2px solid rgba(34,197,94,0.85)'
                    : p.team === 'blue'
                    ? '2px solid rgba(59,130,246,0.85)'
                    : p.team === 'yellow'
                    ? '2px solid rgba(234,179,8,0.9)'
                    : p.id === localPlayerId
                    ? '2px solid #facc15'
                    : '1px solid rgba(148,163,184,0.15)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                <span
                  style={{
                    width: 12,
                    height: 12,
                    borderRadius: '50%',
                    background: p.color,
                    flexShrink: 0,
                  }}
                />
                <div style={{ overflow: 'hidden' }}>
                  <div style={{ fontWeight: 800, fontSize: '0.88rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {p.name}
                  </div>
                  <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>
                    {p.team !== 'none' ? `${p.team.toUpperCase()} • ` : ''}
                    {p.kills} KO • {p.alive ? t.alive : t.outStatus}
                  </div>
                </div>
              </div>
              {p.shieldTimer > 0 && <Shield size={14} color="#2dd4bf" />}
            </div>
          ))}

          {/* Controls Quick Reference */}
          <div style={{ marginTop: 8, padding: 10, borderRadius: 12, background: 'rgba(15, 23, 42, 0.65)', fontSize: '0.78rem', color: '#cbd5e1', lineHeight: 1.55 }}>
            <div style={{ fontWeight: 800, color: '#fde047', marginBottom: 4 }}>{t.controlsHeader}</div>
            <div><b>WASD / Arrows</b>: {t.moveKeys}</div>
            <div><b>Space</b>: {t.placeBombKey}</div>
            <div><b>E / Shift</b>: {t.remoteKey}</div>
            {!isOnline && <div><b>Esc</b>: {t.pause}</div>}
          </div>

          {/* Power-Up Legend */}
          <div style={{ padding: 10, borderRadius: 12, background: 'rgba(15, 23, 42, 0.65)', fontSize: '0.74rem', color: '#94a3b8' }}>
            <div style={{ fontWeight: 800, color: '#38bdf8', marginBottom: 4 }}>{t.powerUpsHeader}</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
              {Object.entries(POWERUP_DEFS).map(([key, def]) => (
                <div key={key} style={{ color: def.color, fontWeight: 700 }}>
                  {def.shortName}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Canvas Arena Container */}
        <div className="canvas-wrapper">
          <canvas
            ref={canvasRef}
            width={840}
            height={700}
            style={{ width: '100%', height: 'auto', display: 'block' }}
          />

          {/* Pre-game 10-second countdown overlay */}
          {startCountdown > 0 && state?.status === 'playing' && (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                background: 'rgba(6, 10, 28, 0.72)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                zIndex: 30,
                pointerEvents: 'auto',
              }}
            >
              <div style={{ fontSize: '1.15rem', color: '#38bdf8', fontWeight: 800, marginBottom: 8 }}>
                {language === 'th' ? 'เตรียมตัว! เกมจะเริ่มใน' : 'GET READY! STARTING IN'}
              </div>
              <div
                style={{
                  fontSize: '4.5rem',
                  fontWeight: 900,
                  color: '#fde047',
                  textShadow: '0 0 28px rgba(250, 204, 21, 0.8)',
                  lineHeight: 1,
                }}
              >
                {startCountdown}
              </div>
            </div>
          )}

          {/* On-Screen Touch Controls for Mobile (Landscape D-Pad + Bomb/Remote) */}
          {showTouchPad && state?.status === 'playing' && (
            <div className="touch-controls-layer">
              <div className="touch-dpad">
                <div />
                <button
                  type="button"
                  className="touch-btn"
                  onPointerDown={(e) => { e.preventDefault(); setTouchDirection('up', true); }}
                  onPointerUp={() => setTouchDirection('up', false)}
                  onPointerLeave={() => setTouchDirection('up', false)}
                  onPointerCancel={() => setTouchDirection('up', false)}
                  aria-label="Up"
                >
                  ▲
                </button>
                <div />
                <button
                  type="button"
                  className="touch-btn"
                  onPointerDown={(e) => { e.preventDefault(); setTouchDirection('left', true); }}
                  onPointerUp={() => setTouchDirection('left', false)}
                  onPointerLeave={() => setTouchDirection('left', false)}
                  onPointerCancel={() => setTouchDirection('left', false)}
                  aria-label="Left"
                >
                  ◀
                </button>
                <div />
                <button
                  type="button"
                  className="touch-btn"
                  onPointerDown={(e) => { e.preventDefault(); setTouchDirection('right', true); }}
                  onPointerUp={() => setTouchDirection('right', false)}
                  onPointerLeave={() => setTouchDirection('right', false)}
                  onPointerCancel={() => setTouchDirection('right', false)}
                  aria-label="Right"
                >
                  ▶
                </button>
                <div />
                <button
                  type="button"
                  className="touch-btn"
                  onPointerDown={(e) => { e.preventDefault(); setTouchDirection('down', true); }}
                  onPointerUp={() => setTouchDirection('down', false)}
                  onPointerLeave={() => setTouchDirection('down', false)}
                  onPointerCancel={() => setTouchDirection('down', false)}
                  aria-label="Down"
                >
                  ▼
                </button>
                <div />
              </div>

              <div className="touch-actions">
                {localPlayer?.hasRemoteBomb && (
                  <button
                    type="button"
                    className="touch-action-btn remote"
                    onPointerDown={(e) => { e.preventDefault(); triggerTouchRemote(); }}
                    aria-label="Remote Detonate"
                  >
                    📡
                  </button>
                )}
                <button
                  type="button"
                  className="touch-action-btn bomb"
                  onPointerDown={(e) => { e.preventDefault(); triggerTouchBomb(); }}
                  aria-label="Place Bomb"
                >
                  💣
                </button>
              </div>
            </div>
          )}

          {/* Pause Modal */}
          {state?.status === 'paused' && (
            <div className="overlay-modal">
              <div className="panel" style={{ padding: 28, textAlign: 'center', maxWidth: 360, width: '100%' }}>
                <h2 style={{ fontSize: '2rem', color: '#fde047', marginBottom: 10 }}>{t.pausedTitle}</h2>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 18 }}>
                  <button className="btn btn-green" onClick={togglePause}>
                    <Play size={18} /> {t.resumeMatch}
                  </button>
                  <button className="btn btn-primary" onClick={handleRematch}>
                    <RotateCcw size={18} /> {t.restartMatch}
                  </button>
                  <button className="btn btn-ghost" onClick={onExit}>
                    <Home size={18} /> {t.returnToMenu}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Match Results Overlay */}
          {(state?.status === 'finished' && state.result || previewVictoryDemo) && (() => {
            const demoPlayer = state?.players[0];
            const activeResult = state?.result ?? {
              winnerId: demoPlayer?.id ?? 'demo_1',
              winnerName: demoPlayer?.name ?? 'Guest_799',
              winningTeam: 'none' as const,
              isDraw: false,
              durationSeconds: 112,
              rankings: (state?.players ?? []).map((p, idx) => ({
                rank: idx + 1,
                playerId: p.id,
                name: p.name,
                characterId: p.characterId,
                cosmetics: p.cosmetics,
                avatarEquipped: p.avatarEquipped,
                color: p.color,
                team: p.team,
                isBot: p.isBot,
                alive: idx === 0,
                kills: idx === 0 ? 3 : 0,
                blocksDestroyed: 12 - idx * 2,
                powerUpsCollected: 5 - idx,
                survivedSeconds: 112 - idx * 18,
              })),
            };
            const topRank = activeResult.rankings[0];
            const topPlayerObj = topRank
              ? state?.players.find((p) => p.id === topRank.playerId)
              : undefined;
            const championCosmetics = topRank?.cosmetics ?? topPlayerObj?.cosmetics;

            return (
              <div className="overlay-modal">
                <div className="panel victory-results-panel">
                  <div style={{ textAlign: 'center', marginBottom: 10 }}>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                      <Trophy size={28} color="#facc15" />
                      <h2 style={{ fontSize: '1.65rem', color: '#fde047', margin: 0 }}>
                        {activeResult.isDraw
                          ? t.drawMatch
                          : activeResult.winningTeam !== 'none'
                          ? `${
                              activeResult.winningTeam === 'red'
                                ? t.redTeam
                                : activeResult.winningTeam === 'green'
                                ? t.greenTeam
                                : activeResult.winningTeam === 'yellow'
                                ? t.yellowTeam
                                : t.blueTeam
                            } ${t.teamWins}`
                          : `${activeResult.winnerName} ${t.playerWins}`}
                      </h2>
                    </div>
                    <p style={{ color: '#94a3b8', fontSize: '0.82rem', marginTop: 2 }}>
                      {t.matchDuration}: {formatTime(activeResult.durationSeconds)}
                    </p>
                    {(() => {
                      const meRank = activeResult.rankings.find((r) => r.playerId === localPlayerId);
                      if (!meRank) return null;
                      const meWon =
                        !activeResult.isDraw &&
                        (activeResult.winningTeam !== 'none'
                          ? meRank.team === activeResult.winningTeam
                          : activeResult.winnerId === localPlayerId);
                      const earnedCoins =
                        (meWon ? 200 : 60) +
                        meRank.kills * 40 +
                        meRank.blocksDestroyed * 5 +
                        meRank.powerUpsCollected * 10;
                      return (
                        <div
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 8,
                            marginTop: 6,
                            padding: '5px 14px',
                            borderRadius: 999,
                            background: 'linear-gradient(135deg, rgba(250,204,21,0.22), rgba(249,115,22,0.22))',
                            border: '1px solid rgba(250,204,21,0.55)',
                            color: '#fde047',
                            fontWeight: 800,
                            fontSize: '0.86rem',
                          }}
                        >
                          <span>◉ +{earnedCoins.toLocaleString()} Coins</span>
                          <span style={{ color: '#e2e8f0', fontWeight: 700, fontSize: '0.76rem' }}>
                            {language === 'th'
                              ? '(เข้ากระเป๋า Avatar Studio แล้ว!)'
                              : language === 'zh'
                              ? '(已存入 3D 时尚工坊钱包!)'
                              : '(Added to Avatar Studio Wallet!)'}
                          </span>
                        </div>
                      );
                    })()}
                  </div>

                  {/* #1 Winner Character Stage with Dance Emote & Emoji Selectors */}
                  {topRank && (
                    <VictoryChampionStage
                      winnerName={topRank.name}
                      characterId={topRank.characterId}
                      cosmetics={championCosmetics}
                      avatarEquipped={topRank.avatarEquipped}
                      team={topRank.team}
                      kills={topRank.kills}
                      isDraw={activeResult.isDraw}
                    />
                  )}

                  {/* Rankings Table */}
                  <div className="victory-rankings-scroll">
                    {activeResult.rankings.map((r) => (
                      <div
                        key={r.playerId}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '6px 12px',
                          borderRadius: 11,
                          background: r.rank === 1 ? 'rgba(250, 204, 21, 0.16)' : 'rgba(30, 41, 82, 0.7)',
                          border: r.playerId === localPlayerId ? '1px solid #facc15' : '1px solid rgba(148,163,184,0.15)',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span className="arcade-font" style={{ width: 24, color: r.rank === 1 ? '#facc15' : '#94a3b8' }}>
                            #{r.rank}
                          </span>
                          <span style={{ width: 9, height: 9, borderRadius: '50%', background: r.color }} />
                          <span style={{ fontWeight: 800, fontSize: '0.9rem' }}>{r.name}</span>
                          {r.team !== 'none' && (
                            <span
                              className={`badge ${
                                r.team === 'red'
                                  ? 'badge-red'
                                  : r.team === 'green'
                                  ? 'badge-green'
                                  : r.team === 'yellow'
                                  ? 'badge-yellow'
                                  : 'badge-blue'
                              }`}
                            >
                              {r.team}
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: '0.78rem', color: '#cbd5e1', display: 'flex', gap: 10 }}>
                          <span>{r.kills} KOs</span>
                          <span>{r.blocksDestroyed} Blocks</span>
                          <span>{r.powerUpsCollected} Items</span>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
                    <button className="btn btn-gold" onClick={handleRematch}>
                      <RotateCcw size={18} /> {t.rematch}
                    </button>
                    <button className="btn btn-ghost" onClick={onExit}>
                      <Home size={18} /> {t.returnToLobby}
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      </div>
    </div>
  );
};
