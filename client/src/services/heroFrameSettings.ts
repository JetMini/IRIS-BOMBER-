/**
 * Hero Frame preference storage & resolver (v2 — all 8 official Hero Frames).
 * Supports Auto (per-character matching), any of the 8 hero frames, or Off.
 */

export type HeroFrameId =
  | 'auto'
  | 'hero1_amber'
  | 'hero2_kage'
  | 'hero3_iris'
  | 'hero4_fenrir'
  | 'hero5_terra'
  | 'hero6_volt'
  | 'hero7_frost'
  | 'hero8_umbra'
  | 'none';

export interface HeroFrameOption {
  id: HeroFrameId;
  label: string;
  color: string;
  imagePath?: string;
}

export const HERO_FRAME_OPTIONS: HeroFrameOption[] = [
  { id: 'auto', label: 'Auto (Match Hero)', color: '#facc15' },
  {
    id: 'hero1_amber',
    label: 'Hero 1 • Amber',
    color: '#f59e0b',
    imagePath: '/assets/hero_frames_v2/hero1_amber.png',
  },
  {
    id: 'hero2_kage',
    label: 'Hero 2 • Kage',
    color: '#22c55e',
    imagePath: '/assets/hero_frames_v2/hero2_kage.png',
  },
  {
    id: 'hero3_iris',
    label: 'Hero 3 • Iris',
    color: '#38bdf8',
    imagePath: '/assets/hero_frames_v2/hero3_iris.png',
  },
  {
    id: 'hero4_fenrir',
    label: 'Hero 4 • Fenrir',
    color: '#ef4444',
    imagePath: '/assets/hero_frames_v2/hero4_fenrir.png',
  },
  {
    id: 'hero5_terra',
    label: 'Hero 5 • Terra',
    color: '#b45309',
    imagePath: '/assets/hero_frames_v2/hero5_terra.png',
  },
  {
    id: 'hero6_volt',
    label: 'Hero 6 • Volt',
    color: '#eab308',
    imagePath: '/assets/hero_frames_v2/hero6_volt.png',
  },
  {
    id: 'hero7_frost',
    label: 'Hero 7 • Frost',
    color: '#60a5fa',
    imagePath: '/assets/hero_frames_v2/hero7_frost.png',
  },
  {
    id: 'hero8_umbra',
    label: 'Hero 8 • Umbra',
    color: '#a855f7',
    imagePath: '/assets/hero_frames_v2/hero8_umbra.png',
  },
  { id: 'none', label: 'Off (Classic)', color: '#94a3b8' },
];

const STORAGE_KEY = 'iris_bomber_hero_frame_v2';

export function getSavedHeroFrame(): HeroFrameId {
  try {
    const val = localStorage.getItem(STORAGE_KEY) as HeroFrameId | null;
    if (val && HERO_FRAME_OPTIONS.some((o) => o.id === val)) {
      return val;
    }
  } catch {
    // ignore storage errors
  }
  return 'auto';
}

export function saveHeroFrame(frameId: HeroFrameId): void {
  try {
    localStorage.setItem(STORAGE_KEY, frameId);
  } catch {
    // ignore storage errors
  }
}

export function resolveHeroFrameImage(
  setting: HeroFrameId,
  characterId: string
): string | null {
  if (setting === 'none') return null;

  if (setting !== 'auto') {
    const found = HERO_FRAME_OPTIONS.find((o) => o.id === setting);
    return found?.imagePath ?? null;
  }

  // Auto mapping across all 8 hero frames
  switch (characterId) {
    case 'lyra':
      return '/assets/hero_frames_v2/hero1_amber.png';
    case 'neko':
    case 'moss':
      return '/assets/hero_frames_v2/hero2_kage.png';
    case 'avatar_male':
    case 'kael':
    case 'iris':
      return '/assets/hero_frames_v2/hero3_iris.png';
    case 'fenrir':
    case 'blaze':
      return '/assets/hero_frames_v2/hero4_fenrir.png';
    case 'rex':
      return '/assets/hero_frames_v2/hero5_terra.png';
    case 'volt':
      return '/assets/hero_frames_v2/hero6_volt.png';
    case 'frost':
    case 'aqua':
      return '/assets/hero_frames_v2/hero7_frost.png';
    case 'avatar_female':
    case 'nova':
    case 'kiko':
    case 'zara':
      return '/assets/hero_frames_v2/hero8_umbra.png';
    default:
      return '/assets/hero_frames_v2/hero3_iris.png';
  }
}
