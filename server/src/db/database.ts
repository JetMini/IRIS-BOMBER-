/**
 * Database abstraction layer for IRIS BOMBER.
 * Currently backed by SQLite (via Node's built-in `node:sqlite`),
 * and structured with standard SQL & an IDatabase interface so
 * swapping to PostgreSQL (`pg`) later requires only a new adapter class.
 */
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import {
  CHARACTERS,
  DEFAULT_COSMETICS,
  getRankTier,
  type CosmeticLoadout,
  type LeaderboardEntry,
  type PlayerStats,
  type UserProfile,
} from '@iris-bomber/shared';

export interface StoredUserRecord {
  id: string;
  username: string;
  passwordHash: string;
  passwordSalt: string;
  isProfilePublic: boolean;
  selectedCharacterId: string;
  unlockedCharacters: string[];
  purchasedCharacters: string[];
  cosmetics: CosmeticLoadout;
  stats: PlayerStats;
  createdAt: string;
}

export interface StoredAvatarStudioRecord {
  userId: string;
  avatarId: string;
  gender: 'male' | 'female';
  demoCoins: number;
  ownedItems: string[];
  equippedItems: Record<string, string | null>;
  savedOutfits: Array<{
    outfitId: string;
    name: string;
    avatarId: string;
    gender: 'male' | 'female';
    equippedItems: Record<string, string | null>;
    createdAt: string;
    updatedAt: string;
  }>;
  updatedAt: string;
}

export interface IDatabase {
  findUserByUsername(username: string): StoredUserRecord | null;
  findUserById(id: string): StoredUserRecord | null;
  createUser(record: StoredUserRecord): void;
  updateUserProfile(
    userId: string,
    updates: {
      selectedCharacterId?: string;
      cosmetics?: CosmeticLoadout;
      unlockedCharacters?: string[];
      purchasedCharacters?: string[];
      isProfilePublic?: boolean;
    }
  ): StoredUserRecord | null;
  recordMatchStats(
    userId: string,
    delta: {
      won: boolean;
      kills: number;
      blocksDestroyed: number;
      powerUpsCollected: number;
      rankPointsDelta?: number;
    }
  ): StoredUserRecord | null;
  getTopLeaderboard(limit?: number): LeaderboardEntry[];
  getAvatarStudioProfile(userId: string): StoredAvatarStudioRecord | null;
  upsertAvatarStudioProfile(record: StoredAvatarStudioRecord): StoredAvatarStudioRecord;
}

export class SQLiteDatabase implements IDatabase {
  private db: DatabaseSync;

  constructor(dbPath = path.resolve(process.cwd(), 'iris_bomber.db')) {
    this.db = new DatabaseSync(dbPath);
    this.initSchema();
  }

  private initSchema(): void {
    // PostgreSQL-compatible schema (TEXT, INTEGER, JSON stored as TEXT)
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        username TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        password_salt TEXT NOT NULL,
        selected_character_id TEXT NOT NULL,
        unlocked_characters_json TEXT NOT NULL,
        cosmetics_json TEXT NOT NULL,
        matches_played INTEGER NOT NULL DEFAULT 0,
        wins INTEGER NOT NULL DEFAULT 0,
        kills INTEGER NOT NULL DEFAULT 0,
        blocks_destroyed INTEGER NOT NULL DEFAULT 0,
        powerups_collected INTEGER NOT NULL DEFAULT 0,
        rank_points INTEGER NOT NULL DEFAULT 1000,
        created_at TEXT NOT NULL
      );
    `);
    // Safe migrations for existing SQLite files
    try {
      this.db.exec('ALTER TABLE users ADD COLUMN rank_points INTEGER NOT NULL DEFAULT 1000');
    } catch {
      // Column already exists
    }
    try {
      this.db.exec('ALTER TABLE users ADD COLUMN is_profile_public INTEGER NOT NULL DEFAULT 1');
    } catch {
      // Column already exists
    }
    try {
      this.db.exec("ALTER TABLE users ADD COLUMN purchased_characters_json TEXT NOT NULL DEFAULT '[]'");
    } catch {
      // Column already exists
    }

    // Separate table for 3D Avatar Studio (zero interference with existing users table)
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS avatar_studio_profiles (
        user_id TEXT PRIMARY KEY,
        avatar_id TEXT NOT NULL,
        gender TEXT NOT NULL,
        demo_coins INTEGER NOT NULL DEFAULT 3500,
        owned_items_json TEXT NOT NULL,
        equipped_items_json TEXT NOT NULL,
        saved_outfits_json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
    `);
  }

  private mapRow(row: Record<string, unknown>): StoredUserRecord {
    return {
      id: String(row.id),
      username: String(row.username),
      passwordHash: String(row.password_hash),
      passwordSalt: String(row.password_salt),
      isProfilePublic: Number(row.is_profile_public ?? 1) !== 0,
      selectedCharacterId: String(row.selected_character_id),
      unlockedCharacters: JSON.parse(String(row.unlocked_characters_json)),
      purchasedCharacters: JSON.parse(String(row.purchased_characters_json || '[]')),
      cosmetics: { ...DEFAULT_COSMETICS, ...JSON.parse(String(row.cosmetics_json)) },
      stats: {
        matchesPlayed: Number(row.matches_played),
        wins: Number(row.wins),
        kills: Number(row.kills),
        blocksDestroyed: Number(row.blocks_destroyed),
        powerUpsCollected: Number(row.powerups_collected),
        rankPoints: Number(row.rank_points ?? 1000),
      },
      createdAt: String(row.created_at),
    };
  }

  public findUserByUsername(username: string): StoredUserRecord | null {
    const stmt = this.db.prepare('SELECT * FROM users WHERE LOWER(username) = LOWER(?)');
    const row = stmt.get(username) as Record<string, unknown> | undefined;
    return row ? this.mapRow(row) : null;
  }

  public findUserById(id: string): StoredUserRecord | null {
    const stmt = this.db.prepare('SELECT * FROM users WHERE id = ?');
    const row = stmt.get(id) as Record<string, unknown> | undefined;
    return row ? this.mapRow(row) : null;
  }

  public createUser(record: StoredUserRecord): void {
    const stmt = this.db.prepare(`
      INSERT INTO users (
        id, username, password_hash, password_salt,
        selected_character_id, unlocked_characters_json, purchased_characters_json, cosmetics_json,
        matches_played, wins, kills, blocks_destroyed, powerups_collected, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(
      record.id,
      record.username,
      record.passwordHash,
      record.passwordSalt,
      record.selectedCharacterId,
      JSON.stringify(record.unlockedCharacters),
      JSON.stringify(record.purchasedCharacters ?? []),
      JSON.stringify(record.cosmetics),
      record.stats.matchesPlayed,
      record.stats.wins,
      record.stats.kills,
      record.stats.blocksDestroyed,
      record.stats.powerUpsCollected,
      record.createdAt
    );
  }

  public updateUserProfile(
    userId: string,
    updates: {
      selectedCharacterId?: string;
      cosmetics?: CosmeticLoadout;
      unlockedCharacters?: string[];
      purchasedCharacters?: string[];
      isProfilePublic?: boolean;
    }
  ): StoredUserRecord | null {
    const existing = this.findUserById(userId);
    if (!existing) return null;

    const nextChar = updates.selectedCharacterId ?? existing.selectedCharacterId;
    const nextCosmetics = updates.cosmetics
      ? { ...existing.cosmetics, ...updates.cosmetics }
      : existing.cosmetics;
    const nextPurchased = updates.purchasedCharacters ?? existing.purchasedCharacters;
    const nextUnlocked = updates.unlockedCharacters ?? nextPurchased;
    const nextPublic =
      typeof updates.isProfilePublic === 'boolean'
        ? updates.isProfilePublic
        : existing.isProfilePublic;

    const stmt = this.db.prepare(`
      UPDATE users
      SET selected_character_id = ?, cosmetics_json = ?, unlocked_characters_json = ?, purchased_characters_json = ?, is_profile_public = ?
      WHERE id = ?
    `);
    stmt.run(
      nextChar,
      JSON.stringify(nextCosmetics),
      JSON.stringify(nextUnlocked),
      JSON.stringify(nextPurchased),
      nextPublic ? 1 : 0,
      userId
    );
    return this.findUserById(userId);
  }

  public recordMatchStats(
    userId: string,
    delta: {
      won: boolean;
      kills: number;
      blocksDestroyed: number;
      powerUpsCollected: number;
      rankPointsDelta?: number;
    }
  ): StoredUserRecord | null {
    const rpDelta = delta.rankPointsDelta ?? (delta.won ? 35 : -10);
    const stmt = this.db.prepare(`
      UPDATE users
      SET
        matches_played = matches_played + 1,
        wins = wins + ?,
        kills = kills + ?,
        blocks_destroyed = blocks_destroyed + ?,
        powerups_collected = powerups_collected + ?,
        rank_points = MAX(0, rank_points + ?)
      WHERE id = ?
    `);
    stmt.run(
      delta.won ? 1 : 0,
      Math.max(0, Math.floor(delta.kills)),
      Math.max(0, Math.floor(delta.blocksDestroyed)),
      Math.max(0, Math.floor(delta.powerUpsCollected)),
      Math.round(rpDelta),
      userId
    );
    return this.findUserById(userId);
  }

  public getTopLeaderboard(limit = 5): LeaderboardEntry[] {
    const stmt = this.db.prepare(`
      SELECT id, username, selected_character_id, rank_points, wins, matches_played, kills, is_profile_public
      FROM users
      ORDER BY rank_points DESC, wins DESC, kills DESC
      LIMIT ?
    `);
    const rows = stmt.all(limit) as Array<Record<string, unknown>>;
    return rows.map((row, idx) => {
      const rp = Number(row.rank_points ?? 1000);
      const wins = Number(row.wins ?? 0);
      const matchesPlayed = Number(row.matches_played ?? 0);
      const isPublic = Number(row.is_profile_public ?? 1) !== 0;
      return {
        rank: idx + 1,
        id: String(row.id),
        username: String(row.username),
        characterId: String(row.selected_character_id || 'kael'),
        rankPoints: rp,
        tier: getRankTier(rp).name,
        wins: isPublic ? wins : 0,
        matchesPlayed: isPublic ? matchesPlayed : 0,
        kills: isPublic ? Number(row.kills ?? 0) : 0,
        winRate: isPublic && matchesPlayed > 0 ? Math.round((wins / matchesPlayed) * 100) : 0,
        isProfilePublic: isPublic,
      };
    });
  }

  public getAvatarStudioProfile(userId: string): StoredAvatarStudioRecord | null {
    const stmt = this.db.prepare('SELECT * FROM avatar_studio_profiles WHERE user_id = ?');
    const row = stmt.get(userId) as Record<string, unknown> | undefined;
    if (!row) return null;
    return {
      userId: String(row.user_id),
      avatarId: String(row.avatar_id),
      gender: row.gender === 'female' ? 'female' : 'male',
      demoCoins: Number(row.demo_coins ?? 3500),
      ownedItems: JSON.parse(String(row.owned_items_json || '[]')),
      equippedItems: JSON.parse(String(row.equipped_items_json || '{}')),
      savedOutfits: JSON.parse(String(row.saved_outfits_json || '[]')),
      updatedAt: String(row.updated_at),
    };
  }

  public upsertAvatarStudioProfile(record: StoredAvatarStudioRecord): StoredAvatarStudioRecord {
    const now = new Date().toISOString();
    const stmt = this.db.prepare(`
      INSERT INTO avatar_studio_profiles (
        user_id, avatar_id, gender, demo_coins,
        owned_items_json, equipped_items_json, saved_outfits_json, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id) DO UPDATE SET
        avatar_id = excluded.avatar_id,
        gender = excluded.gender,
        demo_coins = excluded.demo_coins,
        owned_items_json = excluded.owned_items_json,
        equipped_items_json = excluded.equipped_items_json,
        saved_outfits_json = excluded.saved_outfits_json,
        updated_at = excluded.updated_at
    `);
    stmt.run(
      record.userId,
      record.avatarId,
      record.gender,
      Math.max(0, Math.floor(record.demoCoins)),
      JSON.stringify(record.ownedItems),
      JSON.stringify(record.equippedItems),
      JSON.stringify(record.savedOutfits),
      now
    );
    return this.getAvatarStudioProfile(record.userId) ?? { ...record, updatedAt: now };
  }
}

export function toPublicProfile(rec: StoredUserRecord): UserProfile {
  return {
    id: rec.id,
    username: rec.username,
    isGuest: false,
    isProfilePublic: rec.isProfilePublic,
    selectedCharacterId: rec.selectedCharacterId,
    unlockedCharacters: rec.purchasedCharacters,
    purchasedCharacters: rec.purchasedCharacters,
    cosmetics: rec.cosmetics,
    stats: rec.stats,
    createdAt: rec.createdAt,
  };
}

export function getAllCharacterIds(): string[] {
  return CHARACTERS.map((c) => c.id);
}
