import React, { useEffect, useRef, useState } from 'react';
import {
  DEFAULT_COSMETICS,
  getCharacterById,
  type CosmeticLoadout,
  type Direction,
  type TeamId,
  type VictoryDanceId,
} from '@iris-bomber/shared';
import { Crown, Music, Smile, Sparkles } from 'lucide-react';
import { soundManager } from '../audio/SoundManager';
import { drawCartoonCharacter } from '../game/CanvasRenderer';
import { useLanguage } from '../i18n/LanguageContext';
import { getPerformanceSettings } from '../services/performanceSettings';

export interface VictoryChampionStageProps {
  winnerName: string;
  characterId: string;
  cosmetics?: CosmeticLoadout;
  avatarEquipped?: Record<string, string | null>;
  team?: TeamId;
  kills?: number;
  isDraw?: boolean;
}

interface FloatingEmoji {
  id: number;
  emoji: string;
  offsetX: number;
  driftX: number;
  scale: number;
}

export const VICTORY_DANCES: Array<{
  id: VictoryDanceId;
  icon: string;
  labelTh: string;
  labelEn: string;
  labelZh: string;
}> = [
  { id: 'bounce', icon: '🕺', labelTh: 'กระโดดฉลอง', labelEn: 'Victory Hop', labelZh: '欢呼跳跃' },
  { id: 'spin', icon: '🌪️', labelTh: 'หมุนตัว 360°', labelEn: '360° Spin', labelZh: '360°旋转' },
  { id: 'groove', icon: '🎵', labelTh: 'สเต็ปแดนซ์', labelEn: 'Side Groove', labelZh: '律动摇摆' },
  { id: 'breakdance', icon: '🤸', labelTh: 'ตีลังกาเบรกแดนซ์', labelEn: 'Backflip Flair', labelZh: '炫酷空翻' },
  { id: 'superstar', icon: '🌟', labelTh: 'โพสซุปตาร์', labelEn: 'Superstar Pose', labelZh: '巨星登场' },
];

export const VICTORY_EMOJIS: string[] = ['👑', '🔥', '😂', '😎', '🎉', '💖', '💣', '👍'];

let emojiCounter = 1;

export const VictoryChampionStage: React.FC<VictoryChampionStageProps> = ({
  winnerName,
  characterId,
  cosmetics = DEFAULT_COSMETICS,
  avatarEquipped,
  team = 'none',
  kills = 0,
  isDraw = false,
}) => {
  const { language } = useLanguage();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [activeDance, setActiveDance] = useState<VictoryDanceId>('bounce');
  const [activePanel, setActivePanel] = useState<'none' | 'dance' | 'emoji'>('none');
  const [floatingEmojis, setFloatingEmojis] = useState<FloatingEmoji[]>([]);
  const [headlineEmoji, setHeadlineEmoji] = useState<string>('👑');

  const charDef = getCharacterById(characterId);

  const triggerEmoji = (emoji: string) => {
    soundManager.playEmojiPop();
    setHeadlineEmoji(emoji);
    const id = emojiCounter++;
    const item: FloatingEmoji = {
      id,
      emoji,
      offsetX: (Math.random() - 0.5) * 90,
      driftX: (Math.random() - 0.5) * 44,
      scale: 0.95 + Math.random() * 0.35,
    };
    setFloatingEmojis((prev) => [...prev.slice(-9), item]);
    window.setTimeout(() => {
      setFloatingEmojis((prev) => prev.filter((e) => e.id !== id));
    }, 1550);
  };

  const selectDance = (danceId: VictoryDanceId) => {
    soundManager.playDanceBeat();
    setActiveDance(danceId);
  };

  // Smooth, low-RAM 30 FPS celebration canvas loop for #1 Winner
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const isSpriteChar = Boolean(charDef.spriteBasePath || charDef.avatar3dId || charDef.model3dPath);
    let animId = 0;
    let time = 0;
    let last = performance.now();
    let lastDraw = 0;

    const loop = (now: number) => {
      if (document.hidden) {
        last = now;
        animId = requestAnimationFrame(loop);
        return;
      }

      const quality = getPerformanceSettings().quality;
      const intervalMs = quality === 'lite' ? 1000 / 24 : 1000 / 36;
      if (now - lastDraw < intervalMs) {
        animId = requestAnimationFrame(loop);
        return;
      }

      const dt = Math.min(0.08, (now - last) / 1000);
      last = now;
      lastDraw = now;
      time += dt;

      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // 1. Glowing Champion Podium Ring under character
      const podiumX = w / 2;
      const podiumY = h * 0.78;
      const pulse = 0.5 + 0.5 * Math.sin(time * 5);

      ctx.save();
      ctx.fillStyle = 'rgba(250, 204, 21, 0.18)';
      ctx.beginPath();
      ctx.ellipse(podiumX, podiumY, 54 + pulse * 5, 16 + pulse * 2, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(podiumX, podiumY, 46, 13, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Podium "#1" front plate
      ctx.fillStyle = '#854d0e';
      ctx.beginPath();
      ctx.roundRect(podiumX - 24, podiumY + 4, 48, 16, 6);
      ctx.fill();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.font = '900 11px Nunito, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('TOP #1', podiumX, podiumY + 12.5);
      ctx.restore();

      // 2. Compute Dance Transform (offset, rotation, squash/stretch, facing, walk frame)
      let offsetX = 0;
      let offsetY = 0;
      let rotation = 0;
      let scaleX = 1;
      let scaleY = 1;
      let facing: Direction = 'down';
      let walkTime = time * (isSpriteChar ? 3.2 : 8.5);
      let isMoving = true;

      if (activeDance === 'bounce') {
        const hop = Math.abs(Math.sin(time * 6.5));
        offsetY = -hop * 22;
        scaleX = 1 + (1 - hop) * 0.08 - hop * 0.05;
        scaleY = 1 + hop * 0.1 - (1 - hop) * 0.06;
        rotation = Math.sin(time * 3.25) * 0.12;
      } else if (activeDance === 'spin') {
        const dirs: Direction[] = ['down', 'left', 'up', 'right'];
        const dirIdx = Math.floor((time * 6) % 4);
        facing = dirs[dirIdx];
        offsetY = -Math.abs(Math.sin(time * 6)) * 12;
        scaleX = 0.92 + 0.12 * Math.abs(Math.cos(time * 6));
      } else if (activeDance === 'groove') {
        const beat = Math.sin(time * 5.2);
        offsetX = beat * 24;
        offsetY = -Math.abs(Math.sin(time * 10.4)) * 10;
        rotation = beat * 0.18;
        facing = beat > 0.35 ? 'right' : beat < -0.35 ? 'left' : 'down';
      } else if (activeDance === 'breakdance') {
        const cycle = (time * 1.5) % 1;
        if (cycle < 0.55) {
          const p = cycle / 0.55;
          offsetY = -Math.sin(p * Math.PI) * 32;
          rotation = p * Math.PI * 2;
        } else {
          const p = (cycle - 0.55) / 0.45;
          offsetY = -Math.abs(Math.sin(p * Math.PI * 2)) * 7;
          scaleX = 1.08;
          scaleY = 0.93;
        }
      } else if (activeDance === 'superstar') {
        const sway = Math.sin(time * 4);
        const pop = Math.max(0, Math.sin(time * 8));
        offsetY = -pop * 14;
        scaleX = 1 + pop * 0.14;
        scaleY = 1 + pop * 0.14;
        rotation = sway * 0.1;
        isMoving = pop > 0.25;
        walkTime = time * (isSpriteChar ? 2.2 : 6);
      }

      // 3. Draw Character with active dance choreography
      const baseRadius = isSpriteChar ? w * 0.27 : w * 0.22;
      ctx.save();
      ctx.translate(podiumX + offsetX, h * 0.54 + offsetY);
      ctx.rotate(rotation);
      ctx.scale(scaleX, scaleY);
      drawCartoonCharacter(
        ctx,
        charDef,
        cosmetics,
        0,
        0,
        baseRadius,
        facing,
        walkTime,
        isMoving,
        avatarEquipped
      );
      ctx.restore();

      // 4. Lightweight celebratory sparkles around champion (skipped in Lite mode)
      if (quality !== 'lite') {
        ctx.save();
        const starCount = quality === 'balanced' ? 4 : 7;
        for (let i = 0; i < starCount; i++) {
          const angle = time * 1.8 + (i / starCount) * Math.PI * 2;
          const sx = podiumX + Math.cos(angle) * (54 + (i % 2) * 14);
          const sy = h * 0.46 + Math.sin(angle * 1.3) * 28;
          const sAlpha = 0.35 + 0.55 * Math.abs(Math.sin(time * 4 + i));
          ctx.fillStyle = i % 2 === 0 ? `rgba(253, 224, 71, ${sAlpha})` : `rgba(56, 189, 248, ${sAlpha})`;
          ctx.beginPath();
          ctx.arc(sx, sy, 2.2 + (i % 2), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, [charDef, cosmetics, activeDance]);

  const currentDanceMeta =
    VICTORY_DANCES.find((d) => d.id === activeDance) ?? VICTORY_DANCES[0];
  const danceLabel = (d: (typeof VICTORY_DANCES)[number]) =>
    language === 'th' ? d.labelTh : language === 'zh' ? d.labelZh : d.labelEn;

  const teamBorderColor =
    team === 'red'
      ? '#ef4444'
      : team === 'green'
      ? '#22c55e'
      : team === 'blue'
      ? '#3b82f6'
      : team === 'yellow'
      ? '#eab308'
      : '#facc15';

  return (
    <div className="victory-stage-box">
      {/* Top #1 Champion Character Showcase + Floating Emoji Layer */}
      <div className="victory-character-arena" style={{ borderColor: teamBorderColor }}>
        {/* Speech / Reaction Bubble above #1 Winner */}
        <div className="victory-speech-pill">
          <span>{headlineEmoji}</span>
          <small>{danceLabel(currentDanceMeta)}</small>
        </div>

        {/* Floating Emoji Burst Particles */}
        <div className="victory-emoji-layer" aria-hidden="true">
          {floatingEmojis.map((item) => (
            <span
              key={item.id}
              className="victory-floating-emoji"
              style={
                {
                  left: `calc(50% + ${item.offsetX}px)`,
                  '--drift-x': `${item.driftX}px`,
                  '--emoji-scale': item.scale,
                } as React.CSSProperties
              }
            >
              {item.emoji}
            </span>
          ))}
        </div>

        <canvas
          ref={canvasRef}
          width={200}
          height={146}
          style={{ width: 200, height: 146, display: 'block', margin: '0 auto' }}
        />

        {/* #1 Winner Nameplate & Character Title */}
        <div className="victory-winner-nameplate">
          <span className="victory-rank-crown">
            <Crown size={15} color="#1e1b4b" /> #1
          </span>
          <span className="victory-winner-name">{winnerName}</span>
          <span className="victory-char-tag" style={{ color: charDef.primaryColor }}>
            ({charDef.name}{kills > 0 ? ` • ${kills} KO` : ''})
          </span>
        </div>
      </div>

      {/* Action Buttons to open/select Dance Emote & Emoji Picker */}
      <div className="victory-action-bar">
        <button
          type="button"
          className={`btn btn-sm ${activePanel === 'dance' ? 'btn-gold' : 'btn-primary'}`}
          onClick={() => {
            soundManager.playMenuClick();
            setActivePanel((p) => (p === 'dance' ? 'none' : 'dance'));
          }}
        >
          <Music size={15} />
          {language === 'th'
            ? `เลือกท่าเต้น (${currentDanceMeta.icon})`
            : language === 'zh'
            ? `选择舞蹈 (${currentDanceMeta.icon})`
            : `Dance Emote (${currentDanceMeta.icon})`}
        </button>

        <button
          type="button"
          className={`btn btn-sm ${activePanel === 'emoji' ? 'btn-gold' : 'btn-cyan'}`}
          onClick={() => {
            soundManager.playMenuClick();
            setActivePanel((p) => (p === 'emoji' ? 'none' : 'emoji'));
          }}
        >
          <Smile size={15} />
          {language === 'th'
            ? `ส่งอีโมจิ (${headlineEmoji})`
            : language === 'zh'
            ? `发送表情 (${headlineEmoji})`
            : `Send Emoji (${headlineEmoji})`}
        </button>

        {/* Quick 1-click celebration burst */}
        <button
          type="button"
          className="btn btn-sm btn-green"
          onClick={() => triggerEmoji(headlineEmoji)}
          title={language === 'th' ? 'กดรัวอีโมจิฉลอง!' : 'Spam Emoji!'}
        >
          <Sparkles size={15} /> {headlineEmoji}
        </button>
      </div>

      {/* Expandable Dance Emote Selector Tray */}
      {activePanel === 'dance' && (
        <div className="victory-picker-tray">
          {VICTORY_DANCES.map((d) => {
            const selected = activeDance === d.id;
            return (
              <button
                key={d.id}
                type="button"
                className={`victory-dance-chip ${selected ? 'active' : ''}`}
                onClick={() => selectDance(d.id)}
              >
                <span style={{ fontSize: '1.15rem' }}>{d.icon}</span>
                <span>{danceLabel(d)}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Expandable Emoji Reaction Tray */}
      {activePanel === 'emoji' && (
        <div className="victory-picker-tray emoji-grid">
          {VICTORY_EMOJIS.map((em) => (
            <button
              key={em}
              type="button"
              className={`victory-emoji-btn ${headlineEmoji === em ? 'active' : ''}`}
              onClick={() => triggerEmoji(em)}
            >
              {em}
            </button>
          ))}
        </div>
      )}

      {isDraw && (
        <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: 2 }}>
          {language === 'th' ? 'MVP อันดับ #1 ของรอบนี้' : 'Top #1 MVP of the Match'}
        </div>
      )}
    </div>
  );
};
