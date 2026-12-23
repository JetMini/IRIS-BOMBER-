import React, { useEffect, useRef } from 'react';
import {
  DEFAULT_COSMETICS,
  getCharacterById,
  type CosmeticLoadout,
} from '@iris-bomber/shared';
import { drawCartoonCharacter } from './CanvasRenderer';
import { onBakedAvatarReady } from './avatarSpriteRegistry';
import { getPerformanceSettings } from '../services/performanceSettings';

interface Props {
  characterId: string;
  cosmetics?: CosmeticLoadout;
  avatarEquipped?: Record<string, string | null>;
  /** Canvas pixel width */
  size?: number;
  /** Optional explicit canvas pixel height when rendering tall 2x pop-out showcase heroes */
  canvasHeight?: number;
  /** Optional logical frame width so widening the unclipped canvas padding does not alter character scale */
  referenceWidth?: number;
  /** Optional distance in px from bottom of canvas to character's feet anchor */
  feetBottomOffsetPx?: number;
  /** Optional scale multiplier for hero showcase frames */
  scaleMultiplier?: number;
  animateWalk?: boolean;
}

export const CharacterPreviewCanvas: React.FC<Props> = ({
  characterId,
  cosmetics = DEFAULT_COSMETICS,
  avatarEquipped,
  size = 140,
  canvasHeight,
  referenceWidth,
  feetBottomOffsetPx,
  scaleMultiplier = 1,
  animateWalk = true,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const resolvedHeight = canvasHeight ?? size;
  const baseWidth = referenceWidth ?? size;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const charDef = getCharacterById(characterId);
    const isSpriteChar = Boolean(charDef.spriteBasePath || charDef.avatar3dId || charDef.model3dPath);
    const isTall3dAvatar = Boolean(charDef.avatar3dId);

    // Tall 3D humanoids get the full 2x pop-out multiplier; chibi/GLB/cartoon sprites use a uniform frame-fit scale
    const effectiveScale =
      scaleMultiplier > 1.2 && !isTall3dAvatar
        ? 1 + (scaleMultiplier - 1) * 0.76
        : scaleMultiplier;
    const baseRatio = isTall3dAvatar ? 0.36 : charDef.model3dPath ? 0.33 : charDef.spriteBasePath ? 0.34 : 0.29;
    const radius = baseWidth * baseRatio * effectiveScale;

    // Anchor all character types consistently by their true boots/feet bottom line
    const bottomPad = feetBottomOffsetPx ?? Math.round(canvas.height * 0.11);
    const feetY = canvas.height - bottomPad;
    const feetOffsetFactor = charDef.spriteBasePath ? 0.845 : 0.83;
    const centerY = feetY - radius * feetOffsetFactor;

    const drawFrame = (t: number, moving: boolean) => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      drawCartoonCharacter(
        ctx,
        charDef,
        cosmetics,
        canvas.width / 2,
        centerY,
        radius,
        'down',
        t,
        moving,
        avatarEquipped
      );
    };

    // Static cards (animateWalk === false): draw once instead of spinning a 60fps rAF loop!
    // Also subscribe to 3D baked-avatar completion and async PNG load retries.
    if (!animateWalk) {
      drawFrame(0, false);
      const unsubBaked =
        charDef.avatar3dId || charDef.model3dPath
          ? onBakedAvatarReady(() => drawFrame(0, false))
          : undefined;

      if (!charDef.spriteBasePath) {
        return () => {
          unsubBaked?.();
        };
      }

      let retries = 0;
      const retryTimer = window.setInterval(() => {
        retries++;
        drawFrame(0, false);
        if (retries >= 10) {
          clearInterval(retryTimer);
        }
      }, 140);
      return () => {
        clearInterval(retryTimer);
        unsubBaked?.();
      };
    }

    // Animated walk preview: throttle to lightweight 24 FPS (15 FPS in Lite mode)
    let animId = 0;
    let t = 0;
    let last = performance.now();
    let lastDraw = 0;

    const loop = (now: number) => {
      if (document.hidden) {
        last = now;
        animId = requestAnimationFrame(loop);
        return;
      }
      const quality = getPerformanceSettings().quality;
      const targetIntervalMs = quality === 'lite' ? 1000 / 15 : 1000 / 24;
      if (now - lastDraw < targetIntervalMs) {
        animId = requestAnimationFrame(loop);
        return;
      }
      const dt = Math.min(0.08, (now - last) / 1000);
      last = now;
      lastDraw = now;
      t += dt * (isSpriteChar ? 1.05 : 3.2);
      drawFrame(t, true);
      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, [
    characterId,
    cosmetics,
    avatarEquipped,
    animateWalk,
    size,
    resolvedHeight,
    baseWidth,
    feetBottomOffsetPx,
    scaleMultiplier,
  ]);

  return (
    <canvas
      ref={canvasRef}
      width={size}
      height={resolvedHeight}
      style={{
        width: size,
        height: resolvedHeight,
        display: 'block',
        margin: '0 auto',
        pointerEvents: 'none',
      }}
    />
  );
};
