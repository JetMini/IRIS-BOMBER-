/**
 * Shared TypeScript types for IRIS BOMBER.
 * Used by both the browser client and the authoritative Node.js multiplayer server.
 */

export type MapId = 'forest' | 'desert' | 'ice' | 'volcano' | 'cyber_city' | 'sky_castle';
export type MapSelection = MapId | 'random';

export type GameMode =
  | 'single_player'
  | 'ffa_4'
  | 'ffa_8'
  | 'team_2v2'
  | 'team_2x4'
  | 'team_4v4';

export type AIDifficulty = 'easy' | 'normal' | 'hard';
export type TeamId = 'none' | 'red' | 'blue' | 'green' | 'yellow';
export type Direction = 'up' | 'down' | 'left' | 'right';

/**
 * Tile types on the 2D arena grid.
 */
export enum TileType {
  EMPTY = 0,
  WALL = 1,       // Indestructible solid wall
  BLOCK = 2,      // Destructible obstacle (crates, rocks, ice blocks, obsidian)
  ICE = 3,        // Slippery floor (Ice World)
  LAVA_VENT = 4,  // Periodic hazard tile (Volcano)
}

/**
 * All 8 collectible power-up types.
 */
export type PowerUpType =
  | 'speed_boots'
  | 'bomb_up'
  | 'fire_up'
  | 'bomb_kick'
  | 'shield'
  | 'remote_bomb'
  | 'max_fire'
  | 'heart';

export type CosmeticSlot =
  | 'hat'
  | 'glasses'
  | 'clothing'
  | 'shoes'
  | 'accessory'
  | 'bombSkin'
  | 'explosionSkin'
  | 'victoryEffect';

export interface CosmeticLoadout {
  hat: string;
  glasses: string;
  clothing: string;
  shoes: string;
  accessory: string;
  bombSkin: string;
  explosionSkin: string;
  victoryEffect: string;
}

export interface CosmeticItem {
  id: string;
  slot: CosmeticSlot;
  name: string;
  description: string;
  primaryColor: string;
  accentColor: string;
  rarity: 'classic' | 'rare' | 'epic';
}

export type CharacterCategory = 'basic' | '3d' | 'special' | 'event';

export interface CharacterDef {
  id: string;
  name: string;
  title: string;
  bio: string;
  category: CharacterCategory;
  /** Gold coin purchase price required to unlock this character */
  priceGold: number;
  primaryColor: string;
  secondaryColor: string;
  visorColor: string;
  accentColor: string;
  earStyle: 'antenna' | 'cat' | 'visor' | 'horns' | 'leaf' | 'crown' | 'bunny' | 'fins' | 'flame' | 'star';
  /** Optional base URL path for directional 4x4 PNG walk sprites */
  spriteBasePath?: string;
  /** Optional 3D Universal Base Avatar ID rendered via the 3D Avatar Studio sprite baker */
  avatar3dId?: 'iris_chibi_male_v1' | 'iris_chibi_female_v1';
  /** Optional standalone 3D .glb model path rendered via the 3D sprite baker */
  model3dPath?: string;
}

export interface MapThemeDef {
  id: MapId;
  name: string;
  subtitle: string;
  description: string;
  maxPlayersLabel: string;
  isLargeMap?: boolean;
  hasSlipperyTiles: boolean;
  hasHazardTiles: boolean;
  palette: {
    bgOuter: string;
    floorA: string;
    floorB: string;
    wallTop: string;
    wallSide: string;
    wallAccent: string;
    blockTop: string;
    blockSide: string;
    blockAccent: string;
    specialTile: string;
  };
}

export interface PlayerInput {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  placeBomb: boolean;
  detonateRemote: boolean;
}

export interface PlayerState {
  id: string;
  name: string;
  characterId: string;
  color: string;
  team: TeamId;
  isBot: boolean;
  aiDifficulty?: AIDifficulty;
  cosmetics: CosmeticLoadout;
  /** Optional 3D Avatar Studio equipped items map for 3D playable characters */
  avatarEquipped?: Record<string, string | null>;

  // Grid-space floating coordinates (tile center is x + 0.5, y + 0.5)
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: Direction;
  isMoving: boolean;
  animTime: number;
  placeBombAnimTimer: number;
  defeatAnimTimer: number;

  // Status
  alive: boolean;
  hearts: number;
  invulnerableTimer: number; // Brief post-hit invulnerability
  shieldTimer: number;       // Shield power-up remaining seconds
  maxFireTimer: number;      // Temporary Max Fire remaining seconds

  // Stats / Power-ups
  speed: number;
  maxBombs: number;
  activeBombs: number;
  fireRange: number;
  canKick: boolean;
  hasRemoteBomb: boolean;

  // Match telemetry
  kills: number;
  blocksDestroyed: number;
  powerUpsCollected: number;
  eliminatedAt: number | null;
}

export interface BombState {
  id: string;
  ownerId: string;
  ownerTeam: TeamId;
  gridX: number;
  gridY: number;
  // Floating position when kicked/sliding
  x: number;
  y: number;
  slideDx: number;
  slideDy: number;
  timer: number;      // Seconds until explosion (default 2.5s)
  maxTimer: number;
  range: number;
  isRemote: boolean;
  skin: string;
  explosionSkin: string;
  /** Players still overlapping this bomb right after placement may walk off it */
  passThroughPlayerIds: string[];
}

export interface ExplosionCell {
  x: number;
  y: number;
  kind: 'center' | 'horizontal' | 'vertical' | 'end_up' | 'end_down' | 'end_left' | 'end_right';
}

export interface ExplosionState {
  id: string;
  ownerId: string;
  ownerTeam: TeamId;
  cells: ExplosionCell[];
  timer: number;
  maxTimer: number;
  skin: string;
}

export interface PowerUpItem {
  id: string;
  gridX: number;
  gridY: number;
  type: PowerUpType;
  spawnTime: number;
}

export interface LavaHazardState {
  gridX: number;
  gridY: number;
  phase: 'idle' | 'warning' | 'active';
  timer: number;
}

export interface SuddenDeathWarning {
  gridX: number;
  gridY: number;
  /** 0.0 (just targeted) -> 1.0 (about to slam down) */
  progress: number;
}

export type GameEventType =
  | 'bomb_place'
  | 'bomb_kick'
  | 'explosion'
  | 'block_destroy'
  | 'powerup_pickup'
  | 'player_hit'
  | 'player_defeat'
  | 'sudden_death_start'
  | 'sudden_death_drop'
  | 'match_end';

export interface GameEvent {
  type: GameEventType;
  x?: number;
  y?: number;
  playerId?: string;
  powerUpType?: PowerUpType;
  skin?: string;
}

export interface MatchConfig {
  mode: GameMode;
  mapId: MapId;
  maxPlayers: number;
  botCount: number;
  aiDifficulty: AIDifficulty;
  friendlyFire: boolean;
  enableHearts: boolean;
  matchDurationSeconds: number;
  seed?: number;
}

export interface MatchParticipantConfig {
  id: string;
  name: string;
  characterId: string;
  team: TeamId;
  isBot: boolean;
  aiDifficulty?: AIDifficulty;
  cosmetics: CosmeticLoadout;
  /** Optional 3D Avatar Studio equipped items map for 3D playable characters */
  avatarEquipped?: Record<string, string | null>;
}

export interface PlayerRanking {
  rank: number;
  playerId: string;
  name: string;
  characterId: string;
  cosmetics?: CosmeticLoadout;
  avatarEquipped?: Record<string, string | null>;
  color: string;
  team: TeamId;
  isBot: boolean;
  alive: boolean;
  kills: number;
  blocksDestroyed: number;
  powerUpsCollected: number;
  survivedSeconds: number;
}

export type VictoryDanceId = 'bounce' | 'spin' | 'groove' | 'breakdance' | 'superstar';

export interface VictoryReactionEvent {
  id: string;
  senderId: string;
  senderName: string;
  kind: 'emoji' | 'dance';
  value: string; // Emoji character or VictoryDanceId
}

export interface MatchResult {
  winnerId: string | null;
  winnerName: string | null;
  winningTeam: TeamId;
  isDraw: boolean;
  durationSeconds: number;
  rankings: PlayerRanking[];
}

export interface GameState {
  status: 'playing' | 'paused' | 'finished';
  mapId: MapId;
  mode: GameMode;
  cols: number;
  rows: number;
  tiles: TileType[][];
  players: PlayerState[];
  bombs: BombState[];
  explosions: ExplosionState[];
  powerUps: PowerUpItem[];
  hazards: LavaHazardState[];
  suddenDeathActive?: boolean;
  suddenDeathWarnings?: SuddenDeathWarning[];
  elapsedSeconds: number;
  remainingSeconds: number;
  friendlyFire: boolean;
  enableHearts: boolean;
  result: MatchResult | null;
  events: GameEvent[];
}

/**
 * User account & profile types
 */
export interface PlayerStats {
  matchesPlayed: number;
  wins: number;
  kills: number;
  blocksDestroyed: number;
  powerUpsCollected: number;
  rankPoints?: number;
}

export interface LeaderboardEntry {
  rank: number;
  id: string;
  username: string;
  characterId: string;
  rankPoints: number;
  tier: string;
  wins: number;
  matchesPlayed: number;
  kills: number;
  winRate: number;
  isProfilePublic?: boolean;
}

export type ChatChannel = 'world' | 'friends' | 'team';

export interface ChatMessage {
  id: string;
  channel: ChatChannel;
  senderId: string;
  senderName: string;
  senderCharacterId: string;
  team?: TeamId;
  text: string;
  timestamp: string;
}

export interface PrivateChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderCharacterId: string;
  recipientId: string;
  recipientName: string;
  text: string;
  timestamp: string;
}

export interface AdminSupportMessage {
  id: string;
  ticketUserId: string;
  ticketUsername: string;
  senderId: string;
  senderName: string;
  senderRole: 'player' | 'admin';
  senderCharacterId: string;
  text: string;
  timestamp: string;
}

export interface UserProfile {
  id: string;
  username: string;
  isGuest: boolean;
  role?: 'player' | 'admin';
  isBanned?: boolean;
  isProfilePublic?: boolean;
  selectedCharacterId: string;
  unlockedCharacters: string[];
  /** Characters explicitly purchased in the Character Shop (every character must be bought) */
  purchasedCharacters?: string[];
  cosmetics: CosmeticLoadout;
  stats: PlayerStats;
  createdAt: string;
}

/**
 * Online multiplayer room types
 */
export interface RoomPlayer {
  id: string;
  name: string;
  characterId: string;
  cosmetics: CosmeticLoadout;
  /** Optional 3D Avatar Studio summary badge shown in online multiplayer rooms */
  avatarStudioSummary?: {
    avatarId: string;
    gender: 'male' | 'female';
    equippedCount: number;
    outfitLabel?: string;
    equippedItems?: Record<string, string | null>;
  };
  team: TeamId;
  ready: boolean;
  isHost: boolean;
  isBot: boolean;
}

export interface RoomInfo {
  id: string;
  code: string;
  name: string;
  hostId: string;
  mode: GameMode;
  mapSelection: MapSelection;
  maxPlayers: number;
  isPrivate: boolean;
  status: 'waiting' | 'in_game';
  aiDifficulty: AIDifficulty;
  fillWithBots: boolean;
  friendlyFire: boolean;
  enableHearts: boolean;
  players: RoomPlayer[];
}
