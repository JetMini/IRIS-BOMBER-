import React from 'react';
import { getCharacterById, type CosmeticLoadout } from '@iris-bomber/shared';
import { CharacterPreviewCanvas } from './CharacterPreviewCanvas';
import {
  resolveHeroFrameImage,
  type HeroFrameId,
} from '../services/heroFrameSettings';

interface HeroFramedPreviewProps {
  characterId: string;
  cosmetics?: CosmeticLoadout;
  avatarEquipped?: Record<string, string | null>;
  frameSetting: HeroFrameId;
  /** Overall frame card width in px (aspect ratio matches the 1:1.9 hero frame v2) */
  width?: number;
  /** 3D Pop-Out hero scale multiplier (default 1.88 = 2x giant showcase scale) */
  heroScale?: number;
  animateWalk?: boolean;
}

export const HeroFramedPreview: React.FC<HeroFramedPreviewProps> = ({
  characterId,
  cosmetics,
  avatarEquipped,
  frameSetting,
  width = 180,
  heroScale = 1.88,
  animateWalk = true,
}) => {
  const frameImg = resolveHeroFrameImage(frameSetting, characterId);

  if (!frameImg) {
    const offSize = Math.round(width * 1.9);
    return (
      <CharacterPreviewCanvas
        characterId={characterId}
        cosmetics={cosmetics}
        avatarEquipped={avatarEquipped}
        size={offSize}
        canvasHeight={Math.round(width * 2.2)}
        referenceWidth={width}
        scaleMultiplier={heroScale}
        animateWalk={animateWalk}
      />
    );
  }

  // Frame card dimensions + extra top headroom only for tall 3D humanoids so chibi cards stay vertically centered
  const charDef = getCharacterById(characterId);
  const frameH = Math.round(width * 1.9);
  const headroomTop =
    charDef.avatar3dId && heroScale > 1.35
      ? Math.round(width * 0.48)
      : Math.round(width * 0.05);
  const totalH = frameH + headroomTop;

  // Oversized unclipped canvas centered over the exact glowing pedestal disc center (26.3% from bottom = 0.50 * width)
  const canvasW = Math.round(width * 2.05);
  const canvasH = Math.round(width * 2.45);
  const pedestalFromBottom = Math.round(width * 0.50);
  const feetBottomPad = Math.round(width * 0.24);
  const canvasBottomPx = pedestalFromBottom - feetBottomPad;

  return (
    <div
      style={{
        position: 'relative',
        width,
        height: totalH,
        margin: '0 auto',
        flexShrink: 0,
        overflow: 'visible',
      }}
    >
      {/* Official Hero Frame Card (anchored at bottom so pedestal height is invariant) */}
      <img
        src={frameImg}
        alt="Hero Frame"
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          width: '100%',
          height: frameH,
          objectFit: 'contain',
          pointerEvents: 'none',
          userSelect: 'none',
          zIndex: 1,
        }}
      />
      {/* Giant 2x Pop-Out Character standing dead-center on the glowing pedestal (renders in front of frame border!) */}
      <div
        style={{
          position: 'absolute',
          left: '50%',
          bottom: canvasBottomPx,
          transform: 'translateX(-50%)',
          width: canvasW,
          height: canvasH,
          pointerEvents: 'none',
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'center',
          zIndex: 3,
        }}
      >
        <CharacterPreviewCanvas
          characterId={characterId}
          cosmetics={cosmetics}
          avatarEquipped={avatarEquipped}
          size={canvasW}
          canvasHeight={canvasH}
          referenceWidth={width}
          feetBottomOffsetPx={feetBottomPad}
          scaleMultiplier={heroScale}
          animateWalk={animateWalk}
        />
      </div>
    </div>
  );
};
