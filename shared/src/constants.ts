/**
 * Core constants, 10 original characters, cosmetic catalog, and 4 map definitions.
 */
import type {
  CharacterDef,
  CosmeticItem,
  CosmeticLoadout,
  MapId,
  MapThemeDef,
  PowerUpType,
} from './types.js';

export const GAME_CONSTANTS = {
  DEFAULT_BOMB_TIMER: 2.75,      // Comfortable 2.75s countdown for easier escapes (great over VPN)
  EXPLOSION_DURATION: 0.48,      // Crisp explosion clear time so lanes reopen smoothly
  BASE_PLAYER_SPEED: 4.4,        // Snappier base movement speed (tiles/sec)
  SPEED_PER_BOOT: 0.65,          // Added speed per Speed Boots pickup
  MAX_PLAYER_SPEED: 7.5,
  BASE_MAX_BOMBS: 1,
  MAX_BOMBS_CAP: 7,
  BASE_FIRE_RANGE: 2,
  MAX_FIRE_RANGE_CAP: 8,
  TEMP_MAX_FIRE_RANGE: 8,
  TEMP_MAX_FIRE_DURATION: 12,    // Seconds
  SHIELD_DURATION: 9.5,          // More forgiving shield duration
  HIT_INVULNERABLE_DURATION: 2.2,// Extra mercy invulnerability after surviving a hit
  BOMB_KICK_SPEED: 9.5,          // Tiles per second
  POWERUP_DROP_CHANCE: 0.44,     // 44% item drop rate for faster, more rewarding power-up progression
  PLAYER_RADIUS: 0.25,           // Slimmer hitbox so characters never snag on pillar corners
  CORNER_ASSIST: 0.66,           // Smoother auto-slide around tight corners
  DEFAULT_MATCH_SECONDS: 180,    // 3-minute match timer
  SUDDEN_DEATH_WARNING_SECONDS: 40, // HUD alert countdown before walls start closing
  SUDDEN_DEATH_START_SECONDS: 35,   // Spiral indestructible blocks begin dropping inward
  SMALL_ARENA: { cols: 13, rows: 11 }, // Up to 4 players
  LARGE_ARENA: { cols: 15, rows: 13 }, // Up to 8 players
  XL_ARENA: { cols: 17, rows: 15 },    // Extra-large 8-player showcase maps
} as const;

export const DEFAULT_COSMETICS: CosmeticLoadout = {
  hat: 'hat_none',
  glasses: 'glasses_none',
  clothing: 'clothing_default',
  shoes: 'shoes_default',
  accessory: 'acc_none',
  bombSkin: 'bomb_classic',
  explosionSkin: 'exp_plasma',
  victoryEffect: 'vic_confetti',
};

/**
 * Rank Tier helper based on Rank Points (RP).
 */
export function getRankTier(rp: number): { name: string; color: string; minRp: number } {
  if (rp >= 1800) return { name: 'Iris Master', color: '#f472b6', minRp: 1800 };
  if (rp >= 1400) return { name: 'Diamond', color: '#38bdf8', minRp: 1400 };
  if (rp >= 1100) return { name: 'Platinum', color: '#2dd4bf', minRp: 1100 };
  if (rp >= 800) return { name: 'Gold', color: '#facc15', minRp: 800 };
  if (rp >= 450) return { name: 'Silver', color: '#cbd5e1', minRp: 450 };
  return { name: 'Bronze', color: '#fb923c', minRp: 0 };
}

/**
 * Balanced power-up drop weights and UI metadata.
 */
export const POWERUP_DEFS: Record<
  PowerUpType,
  {
    name: string;
    shortName: string;
    description: string;
    color: string;
    bgColor: string;
    weight: number;
    dropsPerMatch: string;
    category: string;
  }
> = {
  speed_boots: {
    name: 'Speed Boots',
    shortName: 'SPEED',
    description: 'Boosts movement speed',
    color: '#38bdf8',
    bgColor: '#0c4a6e',
    weight: 22,
    dropsPerMatch: '3–5',
    category: 'Mobility',
  },
  bomb_up: {
    name: 'Bomb Up',
    shortName: 'BOMB+',
    description: '+1 simultaneous bomb',
    color: '#facc15',
    bgColor: '#713f12',
    weight: 24,
    dropsPerMatch: '4–6',
    category: 'Arsenal',
  },
  fire_up: {
    name: 'Fire Up',
    shortName: 'FIRE+',
    description: '+1 explosion range',
    color: '#fb923c',
    bgColor: '#7c2d12',
    weight: 24,
    dropsPerMatch: '4–6',
    category: 'Firepower',
  },
  bomb_kick: {
    name: 'Bomb Kick',
    shortName: 'KICK',
    description: 'Kick bombs across lanes',
    color: '#a78bfa',
    bgColor: '#4c1d95',
    weight: 10,
    dropsPerMatch: '1–3',
    category: 'Tactical',
  },
  shield: {
    name: 'Aegis Shield',
    shortName: 'SHIELD',
    description: 'Temporary blast protection',
    color: '#2dd4bf',
    bgColor: '#134e4a',
    weight: 8,
    dropsPerMatch: '1–2',
    category: 'Defense',
  },
  remote_bomb: {
    name: 'Remote Trigger',
    shortName: 'REMOTE',
    description: 'Press E/Shift to detonate bombs',
    color: '#f472b6',
    bgColor: '#831843',
    weight: 6,
    dropsPerMatch: '1–2',
    category: 'Tactical',
  },
  max_fire: {
    name: 'Nova Max Fire',
    shortName: 'MAX FIRE',
    description: 'Temporary maximum blast range',
    color: '#ef4444',
    bgColor: '#7f1d1d',
    weight: 4,
    dropsPerMatch: '0–1',
    category: 'Ultimate',
  },
  heart: {
    name: 'Extra Heart',
    shortName: 'HEART',
    description: 'Survive one extra blast',
    color: '#fb7185',
    bgColor: '#881337',
    weight: 5,
    dropsPerMatch: '1–2',
    category: 'Survival',
  },
};

/**
 * Playable IRIS BOMBER Characters (balanced stats, unique personalities & visuals).
 */
export const CHARACTERS: CharacterDef[] = [
  // Note: 3D Avatar Studio base characters (Orion 3D / Stella 3D) are temporarily disabled
  // pending replacement character assets.
  {
    id: 'kael',
    name: 'Kael',
    title: 'Silver Spark',
    bio: 'Silver-haired bomber hero with glowing azure eyes, a blazing orange scarf, and fearless arcade spirit.',
    category: '3d',
    priceGold: 100,
    primaryColor: '#0d9488',
    secondaryColor: '#e2e8f0',
    visorColor: '#38bdf8',
    accentColor: '#f97316',
    earStyle: 'flame',
    spriteBasePath: '/assets/characters/kael',
  },
  {
    id: 'lyra',
    name: 'Lyra',
    title: 'Crimson Valkyrie',
    bio: 'Golden-armored warrior princess with amber eyes and a ruby diadem who leads every charge with courage.',
    category: '3d',
    priceGold: 100,
    primaryColor: '#dc2626',
    secondaryColor: '#fef3c7',
    visorColor: '#fbbf24',
    accentColor: '#facc15',
    earStyle: 'crown',
    spriteBasePath: '/assets/characters/lyra',
  },
  {
    id: 'neko',
    name: 'Neko',
    title: 'Emerald Rogue',
    bio: 'Swift forest cat-ninja in an emerald hood with a golden bell and razor-sharp bomb timing.',
    category: '3d',
    priceGold: 100,
    primaryColor: '#16a34a',
    secondaryColor: '#dcfce7',
    visorColor: '#4ade80',
    accentColor: '#facc15',
    earStyle: 'cat',
    spriteBasePath: '/assets/characters/neko',
  },
  {
    id: 'fenrir',
    name: 'Fenrir',
    title: 'Inferno Wolf',
    bio: 'Fierce wolf-hooded fire spirit wielding blazing bombs and unstoppable wild instincts.',
    category: '3d',
    priceGold: 100,
    primaryColor: '#ef4444',
    secondaryColor: '#fee2e2',
    visorColor: '#f97316',
    accentColor: '#fb923c',
    earStyle: 'horns',
    spriteBasePath: '/assets/characters/fenrir',
  },
  {
    id: 'glb_chibi_knight',
    name: 'Arthur 3D',
    title: 'Chibi Knight',
    bio: 'Armored 3D chibi knight ready to charge through any bomb blast.',
    category: '3d',
    priceGold: 100,
    primaryColor: '#94a3b8',
    secondaryColor: '#e2e8f0',
    visorColor: '#38bdf8',
    accentColor: '#facc15',
    earStyle: 'visor',
    model3dPath: '/assets/models3d/chibi-knight.glb',
  },
  {
    id: 'glb_chibi_ninja',
    name: 'Shinobi 3D',
    title: 'Chibi Ninja',
    bio: 'Stealthy 3D shadow ninja with lightning-fast bomb placement.',
    category: '3d',
    priceGold: 100,
    primaryColor: '#1e293b',
    secondaryColor: '#cbd5e1',
    visorColor: '#ef4444',
    accentColor: '#38bdf8',
    earStyle: 'cat',
    model3dPath: '/assets/models3d/chibi-ninja.glb',
  },
  {
    id: 'glb_chibi_samurai',
    name: 'Musashi 3D',
    title: 'Chibi Samurai',
    bio: 'Honorable 3D samurai warrior forged in volcanic arenas.',
    category: '3d',
    priceGold: 100,
    primaryColor: '#dc2626',
    secondaryColor: '#fef3c7',
    visorColor: '#facc15',
    accentColor: '#f97316',
    earStyle: 'horns',
    model3dPath: '/assets/models3d/chibi-samurai.glb',
  },
  {
    id: 'glb_chibi_wizard',
    name: 'Merlin 3D',
    title: 'Chibi Wizard',
    bio: 'Arcane 3D mage wielding explosive starlight spells.',
    category: '3d',
    priceGold: 100,
    primaryColor: '#7c3aed',
    secondaryColor: '#ede9fe',
    visorColor: '#facc15',
    accentColor: '#38bdf8',
    earStyle: 'star',
    model3dPath: '/assets/models3d/chibi-wizard.glb',
  },
  {
    id: 'glb_chibi_archer',
    name: 'Robin 3D',
    title: 'Chibi Archer',
    bio: 'Sharp-eyed 3D forest ranger with pinpoint bomb kicks.',
    category: '3d',
    priceGold: 100,
    primaryColor: '#16a34a',
    secondaryColor: '#dcfce7',
    visorColor: '#fde047',
    accentColor: '#f59e0b',
    earStyle: 'leaf',
    model3dPath: '/assets/models3d/chibi-archer.glb',
  },
  {
    id: 'glb_chibi_fairy',
    name: 'Lumi 3D',
    title: 'Chibi Fairy',
    bio: 'Luminous 3D fairy sprinter dancing across the arena.',
    category: '3d',
    priceGold: 100,
    primaryColor: '#ec4899',
    secondaryColor: '#fce7f3',
    visorColor: '#38bdf8',
    accentColor: '#fde047',
    earStyle: 'star',
    model3dPath: '/assets/models3d/chibi-fairy.glb',
  },
  {
    id: 'glb_chibi_princess',
    name: 'Aria 3D',
    title: 'Chibi Princess',
    bio: 'Royal 3D champion leading every battle in style.',
    category: '3d',
    priceGold: 100,
    primaryColor: '#f472b6',
    secondaryColor: '#fdf2f8',
    visorColor: '#facc15',
    accentColor: '#a855f7',
    earStyle: 'crown',
    model3dPath: '/assets/models3d/chibi-princess.glb',
  },
  {
    id: 'glb_chibi_caped_hero',
    name: 'Valor 3D',
    title: 'Caped Hero',
    bio: 'Fearless 3D caped defender of the Iris Arena.',
    category: '3d',
    priceGold: 100,
    primaryColor: '#2563eb',
    secondaryColor: '#dbeafe',
    visorColor: '#fde047',
    accentColor: '#ef4444',
    earStyle: 'flame',
    model3dPath: '/assets/models3d/chibi-caped-hero.glb',
  },
  {
    id: 'glb_chibi_explorer',
    name: 'Marco 3D',
    title: 'Chibi Explorer',
    bio: 'Daring 3D treasure hunter who finds every power-up.',
    category: '3d',
    priceGold: 100,
    primaryColor: '#d97706',
    secondaryColor: '#fef3c7',
    visorColor: '#38bdf8',
    accentColor: '#22c55e',
    earStyle: 'antenna',
    model3dPath: '/assets/models3d/chibi-explorer.glb',
  },
  {
    id: 'glb_chibi_astronaut',
    name: 'Astro 3D',
    title: 'Chibi Astronaut',
    bio: 'Zero-gravity 3D space cadet with cosmic bomb mastery.',
    category: '3d',
    priceGold: 100,
    primaryColor: '#0ea5e9',
    secondaryColor: '#f0f9ff',
    visorColor: '#facc15',
    accentColor: '#f97316',
    earStyle: 'visor',
    model3dPath: '/assets/models3d/chibi-astronaut.glb',
  },
  {
    id: 'glb_astronaut',
    name: 'Cosmo 3D',
    title: 'Space Commander',
    bio: 'Full-gear 3D orbital commander built for 8-player battles.',
    category: '3d',
    priceGold: 100,
    primaryColor: '#38bdf8',
    secondaryColor: '#e0f2fe',
    visorColor: '#fbbf24',
    accentColor: '#f43f5e',
    earStyle: 'visor',
    model3dPath: '/assets/models3d/astronaut.glb',
  },
  {
    id: 'glb_deep_sea_diver',
    name: 'Nautilus 3D',
    title: 'Deep Sea Diver',
    bio: 'Heavy-armor 3D abyssal diver unfazed by any explosion.',
    category: '3d',
    priceGold: 100,
    primaryColor: '#0d9488',
    secondaryColor: '#ccfbf1',
    visorColor: '#fde047',
    accentColor: '#fb923c',
    earStyle: 'fins',
    model3dPath: '/assets/models3d/deep-sea-diver.glb',
  },
  {
    id: 'glb_scifi_soldier',
    name: 'Vanguard 3D',
    title: 'Sci-Fi Soldier',
    bio: 'Cybernetic 3D tactical trooper from Neon Cyber City.',
    category: '3d',
    priceGold: 100,
    primaryColor: '#6366f1',
    secondaryColor: '#e0e7ff',
    visorColor: '#22d3ee',
    accentColor: '#f472b6',
    earStyle: 'visor',
    model3dPath: '/assets/models3d/scifi-soldier.glb',
  },
  {
    id: 'iris',
    name: 'Iris',
    title: 'Prism Striker',
    bio: 'Energetic squad captain with a glowing star antenna and lightning reflexes.',
    category: 'basic',
    priceGold: 50,
    primaryColor: '#6366f1',
    secondaryColor: '#e0e7ff',
    visorColor: '#38bdf8',
    accentColor: '#facc15',
    earStyle: 'antenna',
  },
  {
    id: 'blaze',
    name: 'Blaze',
    title: 'Ember Ace',
    bio: 'Fearless volcanic runner who loves chain reactions and fiery combos.',
    category: 'basic',
    priceGold: 50,
    primaryColor: '#ef4444',
    secondaryColor: '#fee2e2',
    visorColor: '#fde047',
    accentColor: '#fb923c',
    earStyle: 'flame',
  },
  {
    id: 'aqua',
    name: 'Aqua',
    title: 'Tide Tactician',
    bio: 'Cool-headed strategist who traps rivals with pinpoint timing.',
    category: 'basic',
    priceGold: 50,
    primaryColor: '#06b6d4',
    secondaryColor: '#cffafe',
    visorColor: '#a5f3fc',
    accentColor: '#3b82f6',
    earStyle: 'fins',
  },
  {
    id: 'moss',
    name: 'Moss',
    title: 'Forest Ranger',
    bio: 'Nimble woodland scout who clears crates faster than anyone.',
    category: 'basic',
    priceGold: 50,
    primaryColor: '#22c55e',
    secondaryColor: '#dcfce7',
    visorColor: '#bef264',
    accentColor: '#f59e0b',
    earStyle: 'leaf',
  },
  {
    id: 'volt',
    name: 'Volt',
    title: 'Turbo Spark',
    bio: 'Hyper-charged speedster always racing for the first Speed Boots.',
    category: 'basic',
    priceGold: 50,
    primaryColor: '#eab308',
    secondaryColor: '#fef9c3',
    visorColor: '#38bdf8',
    accentColor: '#f97316',
    earStyle: 'cat',
  },
  {
    id: 'nova',
    name: 'Nova',
    title: 'Starlight Mystic',
    bio: 'Cosmic champion who turns every arena into a dazzling fireworks show.',
    category: 'basic',
    priceGold: 50,
    primaryColor: '#a855f7',
    secondaryColor: '#f3e8ff',
    visorColor: '#f472b6',
    accentColor: '#fde047',
    earStyle: 'star',
  },
  {
    id: 'frost',
    name: 'Frost',
    title: 'Glacier Dash',
    bio: 'Arctic skater who glides effortlessly across frozen battlegrounds.',
    category: 'basic',
    priceGold: 50,
    primaryColor: '#3b82f6',
    secondaryColor: '#dbeafe',
    visorColor: '#67e8f9',
    accentColor: '#ffffff',
    earStyle: 'visor',
  },
  {
    id: 'kiko',
    name: 'Kiko',
    title: 'Neon Hopper',
    bio: 'Playful arcade trickster known for cheeky last-second bomb kicks.',
    category: 'basic',
    priceGold: 50,
    primaryColor: '#ec4899',
    secondaryColor: '#fce7f3',
    visorColor: '#fde047',
    accentColor: '#22d3ee',
    earStyle: 'bunny',
  },
  {
    id: 'rex',
    name: 'Rex',
    title: 'Canyon Crusher',
    bio: 'Sturdy desert explorer with golden horns and unstoppable grit.',
    category: 'basic',
    priceGold: 50,
    primaryColor: '#f97316',
    secondaryColor: '#ffedd5',
    visorColor: '#4ade80',
    accentColor: '#eab308',
    earStyle: 'horns',
  },
  {
    id: 'zara',
    name: 'Zara',
    title: 'Royal Cyber',
    bio: 'Regal tournament prodigy crowned for crisp remote-bomb mastery.',
    category: 'basic',
    priceGold: 50,
    primaryColor: '#14b8a6',
    secondaryColor: '#ccfbf1',
    visorColor: '#fb7185',
    accentColor: '#facc15',
    earStyle: 'crown',
  },
];

export function getCharacterById(id: string): CharacterDef {
  return CHARACTERS.find((c) => c.id === id) ?? CHARACTERS[0];
}

/**
 * 6 Selectable Maps (4 Classic + 2 Extra-Large 8-Player Test Arenas)
 */
export const MAP_THEMES: Record<MapId, MapThemeDef> = {
  forest: {
    id: 'forest',
    name: 'Emerald Forest',
    subtitle: 'Sunlit Glade',
    description: 'Lush meadows, ancient timber walls, and wooden supply crates.',
    maxPlayersLabel: '2–8 Players',
    hasSlipperyTiles: false,
    hasHazardTiles: false,
    palette: {
      bgOuter: '#14532d',
      floorA: '#4ade80',
      floorB: '#3ccb71',
      wallTop: '#166534',
      wallSide: '#0f3f21',
      wallAccent: '#86efac',
      blockTop: '#d97706',
      blockSide: '#92400e',
      blockAccent: '#fcd34d',
      specialTile: '#22c55e',
    },
  },
  desert: {
    id: 'desert',
    name: 'Sunstone Desert',
    subtitle: 'Golden Dunes',
    description: 'Warm canyon sands, sandstone pillars, and cactus-guarded rocks.',
    maxPlayersLabel: '2–8 Players',
    hasSlipperyTiles: false,
    hasHazardTiles: false,
    palette: {
      bgOuter: '#78350f',
      floorA: '#fcd34d',
      floorB: '#f6c23e',
      wallTop: '#b45309',
      wallSide: '#78350f',
      wallAccent: '#fde68a',
      blockTop: '#d6a271',
      blockSide: '#9a6b42',
      blockAccent: '#16a34a',
      specialTile: '#f59e0b',
    },
  },
  ice: {
    id: 'ice',
    name: 'Crystal Ice World',
    subtitle: 'Slippery Glacier',
    description: 'Sparkling snowfields with slick frozen patches that add momentum.',
    maxPlayersLabel: '2–8 Players',
    hasSlipperyTiles: true,
    hasHazardTiles: false,
    palette: {
      bgOuter: '#1e3a5f',
      floorA: '#e0f2fe',
      floorB: '#bae6fd',
      wallTop: '#38bdf8',
      wallSide: '#0369a1',
      wallAccent: '#f0f9ff',
      blockTop: '#93c5fd',
      blockSide: '#3b82f6',
      blockAccent: '#ffffff',
      specialTile: '#7dd3fc',
    },
  },
  volcano: {
    id: 'volcano',
    name: 'Magma Volcano',
    subtitle: 'Active Caldera',
    description: 'Obsidian fortresses with glowing lava vents that erupt periodically.',
    maxPlayersLabel: '2–8 Players',
    hasSlipperyTiles: false,
    hasHazardTiles: true,
    palette: {
      bgOuter: '#450a0a',
      floorA: '#3f3f46',
      floorB: '#33333a',
      wallTop: '#27272a',
      wallSide: '#18181b',
      wallAccent: '#f97316',
      blockTop: '#7c2d12',
      blockSide: '#431407',
      blockAccent: '#fb923c',
      specialTile: '#ef4444',
    },
  },
  cyber_city: {
    id: 'cyber_city',
    name: 'Neon Cyber City',
    subtitle: 'XL 8-Player Arena (17×15)',
    description: 'Expansive futuristic neon grid built for chaotic 8-player & 4-team battles.',
    maxPlayersLabel: '4–8 Players (XL)',
    isLargeMap: true,
    hasSlipperyTiles: false,
    hasHazardTiles: false,
    palette: {
      bgOuter: '#090d24',
      floorA: '#1e293b',
      floorB: '#172033',
      wallTop: '#312e81',
      wallSide: '#1e1b4b',
      wallAccent: '#22d3ee',
      blockTop: '#7c3aed',
      blockSide: '#4c1d95',
      blockAccent: '#f472b6',
      specialTile: '#06b6d4',
    },
  },
  sky_castle: {
    id: 'sky_castle',
    name: 'Grand Sky Castle',
    subtitle: 'XL 8-Player Arena (17×15)',
    description: 'Majestic cloudtop fortress with wide marble lanes and gilded treasure chests.',
    maxPlayersLabel: '4–8 Players (XL)',
    isLargeMap: true,
    hasSlipperyTiles: false,
    hasHazardTiles: false,
    palette: {
      bgOuter: '#1e1b4b',
      floorA: '#e2e8f0',
      floorB: '#cbd5e1',
      wallTop: '#6366f1',
      wallSide: '#3730a3',
      wallAccent: '#fde047',
      blockTop: '#b45309',
      blockSide: '#78350f',
      blockAccent: '#facc15',
      specialTile: '#818cf8',
    },
  },
};

export const ALL_MAP_IDS: MapId[] = [
  'forest',
  'desert',
  'ice',
  'volcano',
  'cyber_city',
  'sky_castle',
];

/**
 * Purely cosmetic catalog (no competitive advantage).
 */
export const COSMETIC_CATALOG: CosmeticItem[] = [
  // Hats
  { id: 'hat_none', slot: 'hat', name: 'No Hat', description: 'Show off your character head.', primaryColor: '#94a3b8', accentColor: '#cbd5e1', rarity: 'classic' },
  { id: 'hat_crown', slot: 'hat', name: 'Arcade Crown', description: 'Shiny golden champion crown.', primaryColor: '#facc15', accentColor: '#ef4444', rarity: 'epic' },
  { id: 'hat_cap', slot: 'hat', name: 'Turbo Cap', description: 'Retro 90s backwards cap.', primaryColor: '#ef4444', accentColor: '#ffffff', rarity: 'classic' },
  { id: 'hat_wizard', slot: 'hat', name: 'Starlight Hat', description: 'Pointy hat dusted with stars.', primaryColor: '#7c3aed', accentColor: '#facc15', rarity: 'rare' },
  { id: 'hat_beanie', slot: 'hat', name: 'Frost Beanie', description: 'Cozy pom-pom winter beanie.', primaryColor: '#06b6d4', accentColor: '#f0f9ff', rarity: 'classic' },

  // Glasses
  { id: 'glasses_none', slot: 'glasses', name: 'No Glasses', description: 'Clear eyes, full focus.', primaryColor: '#94a3b8', accentColor: '#cbd5e1', rarity: 'classic' },
  { id: 'glasses_shades', slot: 'glasses', name: 'Pixel Shades', description: 'Cool retro neon sunglasses.', primaryColor: '#0f172a', accentColor: '#38bdf8', rarity: 'rare' },
  { id: 'glasses_goggles', slot: 'glasses', name: 'Blast Goggles', description: 'Spark-proof brass goggles.', primaryColor: '#d97706', accentColor: '#67e8f9', rarity: 'classic' },
  { id: 'glasses_star', slot: 'glasses', name: 'Star Specs', description: 'Pop-star shaped shades.', primaryColor: '#ec4899', accentColor: '#fde047', rarity: 'epic' },

  // Clothing
  { id: 'clothing_default', slot: 'clothing', name: 'Standard Suit', description: 'Classic Iris Bomber tunic.', primaryColor: '#6366f1', accentColor: '#ffffff', rarity: 'classic' },
  { id: 'clothing_cyber', slot: 'clothing', name: 'Cyber Jacket', description: 'Neon-trimmed arcade jacket.', primaryColor: '#0f172a', accentColor: '#22d3ee', rarity: 'epic' },
  { id: 'clothing_cape', slot: 'clothing', name: 'Hero Cape', description: 'Flowing crimson champion cape.', primaryColor: '#dc2626', accentColor: '#facc15', rarity: 'rare' },
  { id: 'clothing_hoodie', slot: 'clothing', name: 'Mint Hoodie', description: 'Comfy street-style hoodie.', primaryColor: '#10b981', accentColor: '#ecfdf5', rarity: 'classic' },

  // Shoes
  { id: 'shoes_default', slot: 'shoes', name: 'Classic Boots', description: 'Reliable arena sneakers.', primaryColor: '#334155', accentColor: '#e2e8f0', rarity: 'classic' },
  { id: 'shoes_flame', slot: 'shoes', name: 'Flame Kicks', description: 'Fiery red racing boots.', primaryColor: '#ef4444', accentColor: '#facc15', rarity: 'rare' },
  { id: 'shoes_neon', slot: 'shoes', name: 'Neon Skates', description: 'Glowing cyan arcade kicks.', primaryColor: '#06b6d4', accentColor: '#f472b6', rarity: 'epic' },

  // Accessories
  { id: 'acc_none', slot: 'accessory', name: 'None', description: 'Keep it clean and light.', primaryColor: '#94a3b8', accentColor: '#cbd5e1', rarity: 'classic' },
  { id: 'acc_scarf', slot: 'accessory', name: 'Wind Scarf', description: 'Breezy golden hero scarf.', primaryColor: '#f59e0b', accentColor: '#fef3c7', rarity: 'classic' },
  { id: 'acc_wings', slot: 'accessory', name: 'Holo Wings', description: 'Translucent prismatic wings.', primaryColor: '#a855f7', accentColor: '#38bdf8', rarity: 'epic' },
  { id: 'acc_backpack', slot: 'accessory', name: 'Jet Pack', description: 'Retro twin-thruster pack.', primaryColor: '#64748b', accentColor: '#fb923c', rarity: 'rare' },

  // Bomb Skins
  { id: 'bomb_classic', slot: 'bombSkin', name: 'Classic Orb', description: 'Iconic dark spherical bomb.', primaryColor: '#1e293b', accentColor: '#f97316', rarity: 'classic' },
  { id: 'bomb_neon', slot: 'bombSkin', name: 'Cyber Core', description: 'Glowing cyan plasma core.', primaryColor: '#0891b2', accentColor: '#22d3ee', rarity: 'rare' },
  { id: 'bomb_star', slot: 'bombSkin', name: 'Starlight Bomb', description: 'Golden star-crested orb.', primaryColor: '#eab308', accentColor: '#fef08a', rarity: 'epic' },
  { id: 'bomb_melon', slot: 'bombSkin', name: 'Melon Pop', description: 'Juicy summer watermelon bomb.', primaryColor: '#16a34a', accentColor: '#f43f5e', rarity: 'rare' },

  // Explosion Skins
  { id: 'exp_plasma', slot: 'explosionSkin', name: 'Solar Flare', description: 'Bright golden-orange blast.', primaryColor: '#f97316', accentColor: '#fef08a', rarity: 'classic' },
  { id: 'exp_cyber', slot: 'explosionSkin', name: 'Neon Pulse', description: 'Electric cyan-violet wave.', primaryColor: '#06b6d4', accentColor: '#c084fc', rarity: 'rare' },
  { id: 'exp_rainbow', slot: 'explosionSkin', name: 'Iris Prism', description: 'Dazzling rainbow shockwave.', primaryColor: '#ec4899', accentColor: '#38bdf8', rarity: 'epic' },
  { id: 'exp_frost', slot: 'explosionSkin', name: 'Frost Nova', description: 'Crystalline glacial burst.', primaryColor: '#3b82f6', accentColor: '#e0f2fe', rarity: 'rare' },

  // Victory Effects
  { id: 'vic_confetti', slot: 'victoryEffect', name: 'Party Confetti', description: 'Colorful arcade confetti shower.', primaryColor: '#f43f5e', accentColor: '#facc15', rarity: 'classic' },
  { id: 'vic_fireworks', slot: 'victoryEffect', name: 'Sky Fireworks', description: 'Dazzling star-burst fireworks.', primaryColor: '#a855f7', accentColor: '#38bdf8', rarity: 'epic' },
  { id: 'vic_spotlight', slot: 'victoryEffect', name: 'Golden Aura', description: 'Radiant champion spotlight.', primaryColor: '#eab308', accentColor: '#fef9c3', rarity: 'rare' },
];
