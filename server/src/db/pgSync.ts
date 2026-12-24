import { Pool } from 'pg';
import type { DatabaseSync } from 'node:sqlite';

let pool: Pool | null = null;

export function isPostgresEnabled(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

function getPool(): Pool | null {
  if (!process.env.DATABASE_URL) return null;
  if (!pool) {
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: { rejectUnauthorized: false },
    });
  }
  return pool;
}

export async function initPostgresAndLoadIntoSqlite(sqlite: DatabaseSync): Promise<void> {
  const p = getPool();
  if (!p) return;

  await p.query(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      email TEXT,
      password_hash TEXT NOT NULL,
      password_salt TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'player',
      is_banned INTEGER NOT NULL DEFAULT 0,
      is_profile_public INTEGER NOT NULL DEFAULT 1,
      selected_character_id TEXT NOT NULL DEFAULT 'iris',
      unlocked_characters_json TEXT NOT NULL DEFAULT '[]',
      purchased_characters_json TEXT NOT NULL DEFAULT '[]',
      cosmetics_json TEXT NOT NULL DEFAULT '{}',
      claimed_events_json TEXT NOT NULL DEFAULT '[]',
      matches_played INTEGER NOT NULL DEFAULT 0,
      wins INTEGER NOT NULL DEFAULT 0,
      kills INTEGER NOT NULL DEFAULT 0,
      blocks_destroyed INTEGER NOT NULL DEFAULT 0,
      powerups_collected INTEGER NOT NULL DEFAULT 0,
      rank_points INTEGER NOT NULL DEFAULT 1000,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS reward_keys (
      code TEXT PRIMARY KEY,
      reward_coins INTEGER NOT NULL,
      max_uses INTEGER NOT NULL DEFAULT 1,
      used_count INTEGER NOT NULL DEFAULT 0,
      used_by_json TEXT NOT NULL DEFAULT '[]',
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS avatar_studio_profiles (
      user_id TEXT PRIMARY KEY,
      avatar_id TEXT NOT NULL DEFAULT 'iris-avatar',
      gender TEXT NOT NULL DEFAULT 'male',
      demo_coins INTEGER NOT NULL DEFAULT 1000,
      owned_items_json TEXT NOT NULL DEFAULT '[]',
      equipped_items_json TEXT NOT NULL DEFAULT '{}',
      saved_outfits_json TEXT NOT NULL DEFAULT '[]',
      updated_at TEXT NOT NULL
    );
  `);

  const usersRes = await p.query('SELECT * FROM users');
  const upsertUser = sqlite.prepare(`
    INSERT INTO users (
      id, username, email, password_hash, password_salt, role, is_banned, is_profile_public,
      selected_character_id, unlocked_characters_json, purchased_characters_json, cosmetics_json,
      claimed_events_json, matches_played, wins, kills, blocks_destroyed, powerups_collected,
      rank_points, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      username=excluded.username, email=excluded.email, password_hash=excluded.password_hash,
      password_salt=excluded.password_salt, role=excluded.role, is_banned=excluded.is_banned,
      is_profile_public=excluded.is_profile_public, selected_character_id=excluded.selected_character_id,
      unlocked_characters_json=excluded.unlocked_characters_json,
      purchased_characters_json=excluded.purchased_characters_json,
      cosmetics_json=excluded.cosmetics_json, claimed_events_json=excluded.claimed_events_json,
      matches_played=excluded.matches_played, wins=excluded.wins, kills=excluded.kills,
      blocks_destroyed=excluded.blocks_destroyed, powerups_collected=excluded.powerups_collected,
      rank_points=excluded.rank_points
  `);

  for (const r of usersRes.rows) {
    upsertUser.run(
      r.id, r.username, r.email ?? null, r.password_hash, r.password_salt, r.role ?? 'player',
      Number(r.is_banned ?? 0), Number(r.is_profile_public ?? 1), r.selected_character_id ?? 'iris',
      r.unlocked_characters_json ?? '[]', r.purchased_characters_json ?? '[]',
      r.cosmetics_json ?? '{}', r.claimed_events_json ?? '[]',
      Number(r.matches_played ?? 0), Number(r.wins ?? 0), Number(r.kills ?? 0),
      Number(r.blocks_destroyed ?? 0), Number(r.powerups_collected ?? 0),
      Number(r.rank_points ?? 1000), r.created_at
    );
  }

  const keysRes = await p.query('SELECT * FROM reward_keys');
  const upsertKey = sqlite.prepare(`
    INSERT INTO reward_keys (code, reward_coins, max_uses, used_count, used_by_json, created_by, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(code) DO UPDATE SET
      reward_coins=excluded.reward_coins, max_uses=excluded.max_uses,
      used_count=excluded.used_count, used_by_json=excluded.used_by_json
  `);
  for (const r of keysRes.rows) {
    upsertKey.run(
      r.code, Number(r.reward_coins), Number(r.max_uses), Number(r.used_count),
      r.used_by_json ?? '[]', r.created_by, r.created_at
    );
  }

  const studioRes = await p.query('SELECT * FROM avatar_studio_profiles');
  const upsertStudio = sqlite.prepare(`
    INSERT INTO avatar_studio_profiles (
      user_id, avatar_id, gender, demo_coins, owned_items_json, equipped_items_json, saved_outfits_json, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET
      avatar_id=excluded.avatar_id, gender=excluded.gender, demo_coins=excluded.demo_coins,
      owned_items_json=excluded.owned_items_json, equipped_items_json=excluded.equipped_items_json,
      saved_outfits_json=excluded.saved_outfits_json, updated_at=excluded.updated_at
  `);
  for (const r of studioRes.rows) {
    upsertStudio.run(
      r.user_id, r.avatar_id ?? 'iris-avatar', r.gender ?? 'male', Number(r.demo_coins ?? 1000),
      r.owned_items_json ?? '[]', r.equipped_items_json ?? '{}', r.saved_outfits_json ?? '[]', r.updated_at
    );
  }

  console.log(`[Neon PostgreSQL] Loaded ${usersRes.rows.length} users, ${studioRes.rows.length} studio profiles.`);
}

export function syncUserRowToPostgres(sqlite: DatabaseSync, userId: string): void {
  const p = getPool();
  if (!p) return;
  const r = sqlite.prepare('SELECT * FROM users WHERE id = ?').get(userId) as Record<string, unknown> | undefined;
  if (!r) return;
  p.query(
    `INSERT INTO users (
      id, username, email, password_hash, password_salt, role, is_banned, is_profile_public,
      selected_character_id, unlocked_characters_json, purchased_characters_json, cosmetics_json,
      claimed_events_json, matches_played, wins, kills, blocks_destroyed, powerups_collected,
      rank_points, created_at
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20)
    ON CONFLICT(id) DO UPDATE SET
      username=EXCLUDED.username, email=EXCLUDED.email, password_hash=EXCLUDED.password_hash,
      password_salt=EXCLUDED.password_salt, role=EXCLUDED.role, is_banned=EXCLUDED.is_banned,
      is_profile_public=EXCLUDED.is_profile_public, selected_character_id=EXCLUDED.selected_character_id,
      unlocked_characters_json=EXCLUDED.unlocked_characters_json,
      purchased_characters_json=EXCLUDED.purchased_characters_json,
      cosmetics_json=EXCLUDED.cosmetics_json, claimed_events_json=EXCLUDED.claimed_events_json,
      matches_played=EXCLUDED.matches_played, wins=EXCLUDED.wins, kills=EXCLUDED.kills,
      blocks_destroyed=EXCLUDED.blocks_destroyed, powerups_collected=EXCLUDED.powerups_collected,
      rank_points=EXCLUDED.rank_points`,
    [
      r.id, r.username, r.email ?? null, r.password_hash, r.password_salt, r.role ?? 'player',
      Number(r.is_banned ?? 0), Number(r.is_profile_public ?? 1), r.selected_character_id ?? 'iris',
      r.unlocked_characters_json ?? '[]', r.purchased_characters_json ?? '[]',
      r.cosmetics_json ?? '{}', r.claimed_events_json ?? '[]',
      Number(r.matches_played ?? 0), Number(r.wins ?? 0), Number(r.kills ?? 0),
      Number(r.blocks_destroyed ?? 0), Number(r.powerups_collected ?? 0),
      Number(r.rank_points ?? 1000), r.created_at,
    ]
  ).catch((err) => console.error('[Neon PG] syncUser error:', err));
}

export function syncStudioRowToPostgres(sqlite: DatabaseSync, userId: string): void {
  const p = getPool();
  if (!p) return;
  const r = sqlite.prepare('SELECT * FROM avatar_studio_profiles WHERE user_id = ?').get(userId) as Record<string, unknown> | undefined;
  if (!r) return;
  p.query(
    `INSERT INTO avatar_studio_profiles (
      user_id, avatar_id, gender, demo_coins, owned_items_json, equipped_items_json, saved_outfits_json, updated_at
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
    ON CONFLICT(user_id) DO UPDATE SET
      avatar_id=EXCLUDED.avatar_id, gender=EXCLUDED.gender, demo_coins=EXCLUDED.demo_coins,
      owned_items_json=EXCLUDED.owned_items_json, equipped_items_json=EXCLUDED.equipped_items_json,
      saved_outfits_json=EXCLUDED.saved_outfits_json, updated_at=EXCLUDED.updated_at`,
    [
      r.user_id, r.avatar_id, r.gender, Number(r.demo_coins ?? 1000),
      r.owned_items_json, r.equipped_items_json, r.saved_outfits_json, r.updated_at,
    ]
  ).catch((err) => console.error('[Neon PG] syncStudio error:', err));
}

export function syncRewardKeyToPostgres(sqlite: DatabaseSync, code: string): void {
  const p = getPool();
  if (!p) return;
  const r = sqlite.prepare('SELECT * FROM reward_keys WHERE code = ?').get(code) as Record<string, unknown> | undefined;
  if (!r) return;
  p.query(
    `INSERT INTO reward_keys (code, reward_coins, max_uses, used_count, used_by_json, created_by, created_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7)
     ON CONFLICT(code) DO UPDATE SET
       reward_coins=EXCLUDED.reward_coins, max_uses=EXCLUDED.max_uses,
       used_count=EXCLUDED.used_count, used_by_json=EXCLUDED.used_by_json`,
    [
      r.code,
      Number(r.reward_coins ?? 0),
      Number(r.max_uses ?? 1),
      Number(r.used_count ?? 0),
      r.used_by_json ?? '[]',
      r.created_by ?? '',
      r.created_at ?? new Date().toISOString(),
    ]
  ).catch((err) => console.error('[Neon PostgreSQL] reward_key sync error:', err));
}
