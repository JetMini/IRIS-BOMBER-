/**
 * IRIS BOMBER — Backend Server Entry Point
 * Express REST API (Auth, Profile, Cosmetics, Match Stats) +
 * Authoritative Socket.IO Multiplayer Server + SQLite Persistence.
 */
import crypto from 'node:crypto';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import express from 'express';
import cors from 'cors';
import { Server } from 'socket.io';
import {
  CHARACTERS,
  DEFAULT_COSMETICS,
  getRankTier,
  type ChatChannel,
  type ChatMessage,
  type LeaderboardEntry,
  type PlayerInput,
} from '@iris-bomber/shared';
import {
  SQLiteDatabase,
  getAllCharacterIds,
  toPublicProfile,
} from './db/database.js';
import {
  createSessionToken,
  hashPassword,
  validateCredentials,
  verifyPassword,
  verifySessionToken,
} from './auth/auth.js';
import {
  RoomManager,
  type CreateRoomPayload,
  type JoinRoomPayload,
} from './multiplayer/RoomManager.js';

const PORT = Number(process.env.PORT || 3001);
const CORS_ORIGIN = process.env.CORS_ORIGIN || '*';
const DB_PATH = process.env.DB_PATH || undefined;
const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: CORS_ORIGIN,
    methods: ['GET', 'POST'],
  },
});

const db = new SQLiteDatabase(DB_PATH);
const roomManager = new RoomManager(io);

// In-memory recent chat history for all 3 channels (World, Friends, Team)
const chatHistory: Record<ChatChannel, ChatMessage[]> = {
  world: [
    {
      id: 'sys_w1',
      channel: 'world',
      senderId: 'system',
      senderName: 'IRIS HQ',
      senderCharacterId: 'kael',
      text: 'Welcome to IRIS BOMBER World Chat! Ready to climb the Ranked Top 5?',
      timestamp: new Date().toISOString(),
    },
  ],
  friends: [
    {
      id: 'sys_f1',
      channel: 'friends',
      senderId: 'friend_lyra',
      senderName: 'Lyra_Pro',
      senderCharacterId: 'lyra',
      text: 'Hey! Invite me when you start a Ranked 2v2!',
      timestamp: new Date().toISOString(),
    },
  ],
  team: [
    {
      id: 'sys_t1',
      channel: 'team',
      senderId: 'system',
      senderName: 'Team Comms',
      senderCharacterId: 'neko',
      team: 'red',
      text: 'Coordinate bombs and power-ups with your teammates here!',
      timestamp: new Date().toISOString(),
    },
  ],
};

// Baseline seasonal Top 5 champions (merged with real database players)
const SEASON_CHAMPIONS: Omit<LeaderboardEntry, 'rank'>[] = [
  { id: 'champ_1', username: 'KaelMaster99', characterId: 'kael', rankPoints: 2140, tier: getRankTier(2140).name, wins: 68, matchesPlayed: 84, kills: 194, winRate: 81 },
  { id: 'champ_2', username: 'LyraQueen', characterId: 'lyra', rankPoints: 1895, tier: getRankTier(1895).name, wins: 54, matchesPlayed: 71, kills: 162, winRate: 76 },
  { id: 'champ_3', username: 'NekoShadow', characterId: 'neko', rankPoints: 1640, tier: getRankTier(1640).name, wins: 45, matchesPlayed: 64, kills: 138, winRate: 70 },
  { id: 'champ_4', username: 'FenrirBlaze', characterId: 'fenrir', rankPoints: 1480, tier: getRankTier(1480).name, wins: 39, matchesPlayed: 58, kills: 121, winRate: 67 },
  { id: 'champ_5', username: 'IrisNova', characterId: 'iris', rankPoints: 1310, tier: getRankTier(1310).name, wins: 31, matchesPlayed: 49, kills: 97, winRate: 63 },
];

app.use(cors());
app.use(express.json());

/** Helper to read authenticated user from Authorization: Bearer <token> */
function getAuthUser(req: express.Request) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const userId = verifySessionToken(header.slice(7));
  if (!userId) return null;
  return db.findUserById(userId);
}

// Helper to list real IPv4 LAN addresses for playing with friends on the same Wi-Fi/LAN
function getLanAddresses(): string[] {
  const nets = os.networkInterfaces();
  const ips: string[] = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] ?? []) {
      if (net.family === 'IPv4' && !net.internal) {
        ips.push(net.address);
      }
    }
  }
  // Prefer standard home/office LAN ranges (192.168.x.x, 10.x.x.x, 172.16-31.x.x) first
  const isPrivateLan = (ip: string) =>
    ip.startsWith('192.168.') || ip.startsWith('10.') || /^172\.(1[6-9]|2\d|3[01])\./.test(ip);
  return ips.sort((a, b) => Number(isPrivateLan(b)) - Number(isPrivateLan(a)));
}

// Health check
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    game: 'IRIS BOMBER',
    rooms: roomManager.getPublicRoomList().length,
    onlineCount: io.engine.clientsCount,
  });
});

// LAN multiplayer join info (detects Vite dev port 5173 even behind changeOrigin proxy)
app.get('/api/lan-info', (req, res) => {
  const ips = getLanAddresses();
  const hostHeader = String(req.headers.host ?? '');
  const forwardedHost = String(req.headers['x-forwarded-host'] ?? '');
  const referer = String(req.headers.referer ?? '');
  const isViteDev =
    hostHeader.includes(':5173') ||
    forwardedHost.includes(':5173') ||
    referer.includes(':5173');
  const activePort = isViteDev ? 5173 : PORT;
  res.json({
    ips,
    urls: ips.map((ip) => `http://${ip}:${activePort}`),
    serverPort: PORT,
  });
});

// Top 5 Ranked Leaderboard
app.get('/api/leaderboard', (_req, res) => {
  const realPlayers = db.getTopLeaderboard(10);
  const combined = [...realPlayers, ...SEASON_CHAMPIONS]
    .sort((a, b) => b.rankPoints - a.rankPoints || b.wins - a.wins)
    .slice(0, 5)
    .map((entry, idx) => ({ ...entry, rank: idx + 1 }));
  res.json({ leaderboard: combined });
});

// Register new account
app.post('/api/auth/register', (req, res) => {
  const { username = '', password = '' } = req.body ?? {};
  const validationError = validateCredentials(String(username), String(password));
  if (validationError) {
    res.status(400).json({ error: validationError });
    return;
  }

  const cleanUser = String(username).trim();
  if (db.findUserByUsername(cleanUser)) {
    res.status(409).json({ error: 'Username is already taken.' });
    return;
  }

  const { hash, salt } = hashPassword(String(password));
  const id = `usr_${crypto.randomUUID()}`;
  const record = {
    id,
    username: cleanUser,
    passwordHash: hash,
    passwordSalt: salt,
    isProfilePublic: true,
    selectedCharacterId: 'iris',
    unlockedCharacters: [],
    purchasedCharacters: [],
    cosmetics: { ...DEFAULT_COSMETICS },
    stats: {
      matchesPlayed: 0,
      wins: 0,
      kills: 0,
      blocksDestroyed: 0,
      powerUpsCollected: 0,
    },
    createdAt: new Date().toISOString(),
  };

  db.createUser(record);
  const token = createSessionToken(id);
  res.status(201).json({ token, profile: toPublicProfile(record) });
});

// Login to existing account
app.post('/api/auth/login', (req, res) => {
  const { username = '', password = '' } = req.body ?? {};
  const record = db.findUserByUsername(String(username).trim());
  if (!record || !verifyPassword(String(password), record.passwordSalt, record.passwordHash)) {
    res.status(401).json({ error: 'Invalid username or password.' });
    return;
  }

  const token = createSessionToken(record.id);
  res.json({ token, profile: toPublicProfile(record) });
});

// Fetch current authenticated profile
app.get('/api/profile', (req, res) => {
  const user = getAuthUser(req);
  if (!user) {
    res.status(401).json({ error: 'Not authenticated.' });
    return;
  }
  res.json({ profile: toPublicProfile(user) });
});

// Save selected character, cosmetics & profile privacy (only allows equipping purchased characters)
app.put('/api/profile', (req, res) => {
  const user = getAuthUser(req);
  if (!user) {
    res.status(401).json({ error: 'Not authenticated.' });
    return;
  }
  const { selectedCharacterId, cosmetics, isProfilePublic } = req.body ?? {};
  const safeSelected =
    typeof selectedCharacterId === 'string' &&
    user.purchasedCharacters.includes(selectedCharacterId)
      ? selectedCharacterId
      : undefined;
  const updated = db.updateUserProfile(user.id, {
    selectedCharacterId: safeSelected,
    cosmetics,
    isProfilePublic: typeof isProfilePublic === 'boolean' ? isProfilePublic : undefined,
  });
  if (!updated) {
    res.status(404).json({ error: 'Profile not found.' });
    return;
  }
  res.json({ profile: toPublicProfile(updated) });
});

// Authoritative Character Purchase with Gold Coins (Basic = 50 Gold, 3D = 100 Gold)
app.post('/api/characters/purchase', (req, res) => {
  const user = getAuthUser(req);
  if (!user) {
    res.status(401).json({ error: 'Not authenticated.' });
    return;
  }
  const { characterId = '' } = req.body ?? {};
  const charDef = CHARACTERS.find((c) => c.id === String(characterId));
  if (!charDef) {
    res.status(404).json({ error: 'ไม่พบตัวละครนี้ในระบบ' });
    return;
  }
  if (user.purchasedCharacters.includes(charDef.id)) {
    res.status(409).json({ error: 'คุณเป็นเจ้าของตัวละครนี้อยู่แล้ว' });
    return;
  }

  const wallet = getOrCreateServerAvatarStudio(user.id);
  const price = charDef.priceGold;
  if (wallet.demoCoins < price) {
    res.status(400).json({
      error: `เหรียญทองไม่เพียงพอ (ต้องการ ${price} เหรียญทอง, มีอยู่ ${wallet.demoCoins} เหรียญทอง)`,
    });
    return;
  }

  const nextGoldCoins = wallet.demoCoins - price;
  db.upsertAvatarStudioProfile({
    ...wallet,
    demoCoins: nextGoldCoins,
  });

  const nextPurchased = Array.from(new Set([...user.purchasedCharacters, charDef.id]));
  const updatedUser = db.updateUserProfile(user.id, {
    selectedCharacterId: charDef.id,
    purchasedCharacters: nextPurchased,
    unlockedCharacters: nextPurchased,
  });
  if (!updatedUser) {
    res.status(404).json({ error: 'Profile not found.' });
    return;
  }

  res.json({
    profile: toPublicProfile(updatedUser),
    goldCoins: nextGoldCoins,
  });
});

// Record completed match stats
app.post('/api/profile/stats', (req, res) => {
  const user = getAuthUser(req);
  if (!user) {
    res.status(401).json({ error: 'Not authenticated.' });
    return;
  }
  const { won = false, kills = 0, blocksDestroyed = 0, powerUpsCollected = 0, rankPointsDelta } = req.body ?? {};
  const cleanKills = Math.max(0, Number(kills) || 0);
  const cleanBlocks = Math.max(0, Number(blocksDestroyed) || 0);
  const cleanPowerUps = Math.max(0, Number(powerUpsCollected) || 0);
  const updated = db.recordMatchStats(user.id, {
    won: Boolean(won),
    kills: cleanKills,
    blocksDestroyed: cleanBlocks,
    powerUpsCollected: cleanPowerUps,
    rankPointsDelta: typeof rankPointsDelta === 'number' ? rankPointsDelta : undefined,
  });
  if (!updated) {
    res.status(404).json({ error: 'Profile not found.' });
    return;
  }

  // Credit earned match coins directly into the player's 3D Avatar Studio wallet
  const earnedCoins =
    (Boolean(won) ? 200 : 60) + cleanKills * 40 + cleanBlocks * 5 + cleanPowerUps * 10;
  const currentStudio = getOrCreateServerAvatarStudio(user.id);
  db.upsertAvatarStudioProfile({
    ...currentStudio,
    demoCoins: Math.min(999999, currentStudio.demoCoins + earnedCoins),
  });

  res.json({ profile: toPublicProfile(updated), earnedCoins });
});

// ==================== 3D AVATAR STUDIO ACCOUNT SYNC & SERVER SHOP VERIFICATION ====================
const SERVER_SHOP_PRICES: Record<string, { price: number; slot: string; isDefault?: boolean }> = {
  hair_spiky_azure: { price: 0, slot: 'hair', isDefault: true },
  hair_ponytail_rose: { price: 0, slot: 'hair', isDefault: true },
  hair_silver_bob: { price: 280, slot: 'hair' },
  hair_buzzed_street: { price: 150, slot: 'hair' },
  hair_afro_curls: { price: 260, slot: 'hair' },
  shirt_arcade_cyan: { price: 0, slot: 'top', isDefault: true },
  shirt_starlight_pink: { price: 0, slot: 'top', isDefault: true },
  shirt_pro_jersey: { price: 320, slot: 'top' },
  jacket_neon_bomber: { price: 580, slot: 'jacket' },
  jacket_mint_hoodie: { price: 420, slot: 'jacket' },
  pants_navy_cargo: { price: 0, slot: 'bottom', isDefault: true },
  pants_denim_classic: { price: 180, slot: 'bottom' },
  pants_cyber_jogger: { price: 490, slot: 'bottom' },
  skirt_pleated_sky: { price: 0, slot: 'bottom', isDefault: true },
  skirt_starlight_violet: { price: 360, slot: 'bottom' },
  shoes_arcade_runners: { price: 0, slot: 'shoes', isDefault: true },
  shoes_gold_boots: { price: 290, slot: 'shoes' },
  shoes_cyber_kicks: { price: 540, slot: 'shoes' },
  hat_turbo_cap: { price: 200, slot: 'hat', isDefault: true },
  hat_artist_beret: { price: 340, slot: 'hat' },
  hat_champion_crown: { price: 1200, slot: 'hat' },
  glasses_cyber_visor: { price: 480, slot: 'glasses' },
  glasses_retro_round: { price: 160, slot: 'glasses', isDefault: true },
  glasses_pop_star: { price: 350, slot: 'glasses' },
  acc_face_hero_beard: { price: 180, slot: 'faceAccessory' },
  acc_face_star_sticker: { price: 260, slot: 'faceAccessory' },
  acc_face_ninja_mask: { price: 440, slot: 'faceAccessory' },
  acc_back_jetpack: { price: 650, slot: 'backAccessory' },
  acc_back_holo_wings: { price: 1350, slot: 'backAccessory' },
  fx_orbit_starlight: { price: 1100, slot: 'specialEffect' },
  jacket_royal_prism_coat: { price: 1600, slot: 'jacket' },
  fx_cyber_prism_aura: { price: 1450, slot: 'specialEffect' },
};

const SERVER_STARTER_OWNED = Object.entries(SERVER_SHOP_PRICES)
  .filter(([, meta]) => meta.isDefault)
  .map(([id]) => id);

function getOrCreateServerAvatarStudio(userId: string) {
  const existing = db.getAvatarStudioProfile(userId);
  if (existing) return existing;
  return db.upsertAvatarStudioProfile({
    userId,
    avatarId: 'iris_chibi_male_v1',
    gender: 'male',
    demoCoins: 3500,
    ownedItems: [...SERVER_STARTER_OWNED],
    equippedItems: {
      hair: 'hair_spiky_azure',
      top: 'shirt_arcade_cyan',
      jacket: null,
      bottom: 'pants_navy_cargo',
      shoes: 'shoes_arcade_runners',
      hat: null,
      glasses: null,
      faceAccessory: null,
      backAccessory: null,
      specialEffect: null,
    },
    savedOutfits: [],
    updatedAt: new Date().toISOString(),
  });
}

// Fetch authenticated player's 3D Avatar Studio profile from SQLite
app.get('/api/avatar-studio', (req, res) => {
  const user = getAuthUser(req);
  if (!user) {
    res.status(401).json({ error: 'Not authenticated.' });
    return;
  }
  const record = getOrCreateServerAvatarStudio(user.id);
  res.json({ avatarProfile: record });
});

// Save equipped items, base gender/avatar, and saved outfit presets (verifies item ownership on server!)
app.put('/api/avatar-studio', (req, res) => {
  const user = getAuthUser(req);
  if (!user) {
    res.status(401).json({ error: 'Not authenticated.' });
    return;
  }
  const current = getOrCreateServerAvatarStudio(user.id);
  const ownedSet = new Set([...SERVER_STARTER_OWNED, ...current.ownedItems]);
  const body = req.body ?? {};

  const gender: 'male' | 'female' = body.gender === 'female' ? 'female' : 'male';
  const avatarId =
    gender === 'female' ? 'iris_chibi_female_v1' : 'iris_chibi_male_v1';

  // Server-side ownership verification on equippedItems
  const rawEquipped = (body.equippedItems ?? current.equippedItems) as Record<string, string | null>;
  const verifiedEquipped: Record<string, string | null> = {};
  for (const [slot, itemId] of Object.entries(rawEquipped)) {
    if (itemId && ownedSet.has(itemId) && SERVER_SHOP_PRICES[itemId]?.slot === slot) {
      verifiedEquipped[slot] = itemId;
    } else {
      verifiedEquipped[slot] = null;
    }
  }

  const rawOutfits = Array.isArray(body.savedOutfits) ? body.savedOutfits.slice(0, 30) : current.savedOutfits;
  const updated = db.upsertAvatarStudioProfile({
    ...current,
    avatarId,
    gender,
    ownedItems: Array.from(ownedSet),
    equippedItems: verifiedEquipped,
    savedOutfits: rawOutfits,
  });

  res.json({ avatarProfile: updated });
});

// Authoritative server-side Demo Coin shop purchase (prevents duplicate purchase & verifies balance)
app.post('/api/avatar-studio/purchase', (req, res) => {
  const user = getAuthUser(req);
  if (!user) {
    res.status(401).json({ error: 'Not authenticated.' });
    return;
  }
  const { itemId = '', autoEquip = true } = req.body ?? {};
  const meta = SERVER_SHOP_PRICES[String(itemId)];
  if (!meta) {
    res.status(404).json({ error: 'ไม่พบไอเทมนี้ในร้านค้าเซิร์ฟเวอร์' });
    return;
  }

  const current = getOrCreateServerAvatarStudio(user.id);
  if (current.ownedItems.includes(String(itemId))) {
    res.status(409).json({ error: 'คุณเป็นเจ้าของไอเทมชิ้นนี้อยู่แล้ว ไม่สามารถซื้อซ้ำได้' });
    return;
  }
  if (current.demoCoins < meta.price) {
    res.status(400).json({ error: 'เหรียญทดลองในบัญชีไม่เพียงพอ' });
    return;
  }

  const nextOwned = [...current.ownedItems, String(itemId)];
  const nextEquipped = autoEquip
    ? { ...current.equippedItems, [meta.slot]: String(itemId) }
    : current.equippedItems;

  const updated = db.upsertAvatarStudioProfile({
    ...current,
    demoCoins: current.demoCoins - meta.price,
    ownedItems: nextOwned,
    equippedItems: nextEquipped,
  });
  res.json({ avatarProfile: updated });
});

// Refill fictional Demo Coins for testing on authenticated account
app.post('/api/avatar-studio/refill-demo', (req, res) => {
  const user = getAuthUser(req);
  if (!user) {
    res.status(401).json({ error: 'Not authenticated.' });
    return;
  }
  const current = getOrCreateServerAvatarStudio(user.id);
  const updated = db.upsertAvatarStudioProfile({
    ...current,
    demoCoins: Math.min(99999, current.demoCoins + 2000),
  });
  res.json({ avatarProfile: updated });
});

// Socket.IO Multiplayer & Real-Time Chat Events
const broadcastOnlineCount = () => {
  io.emit('server:online_count', io.engine.clientsCount);
};

io.on('connection', (socket) => {
  broadcastOnlineCount();
  socket.emit('rooms:list', roomManager.getPublicRoomList());
  socket.emit('chat:history', chatHistory);

  socket.on('server:get_online_count', () => {
    socket.emit('server:online_count', io.engine.clientsCount);
  });

  socket.on('chat:get', () => {
    socket.emit('chat:history', chatHistory);
  });

  socket.on(
    'chat:send',
    (payload: {
      channel: ChatChannel;
      senderId: string;
      senderName: string;
      senderCharacterId: string;
      team?: 'none' | 'red' | 'blue' | 'green' | 'yellow';
      text: string;
    }) => {
      const text = String(payload?.text ?? '').trim().slice(0, 220);
      const channel: ChatChannel =
        payload?.channel === 'friends' || payload?.channel === 'team' ? payload.channel : 'world';
      if (!text) return;

      const msg: ChatMessage = {
        id: `msg_${crypto.randomUUID().slice(0, 8)}`,
        channel,
        senderId: String(payload.senderId || socket.id),
        senderName: String(payload.senderName || 'Player').slice(0, 24),
        senderCharacterId: String(payload.senderCharacterId || 'kael'),
        team: payload.team,
        text,
        timestamp: new Date().toISOString(),
      };

      chatHistory[channel].push(msg);
      if (chatHistory[channel].length > 50) {
        chatHistory[channel].shift();
      }
      io.emit('chat:message', msg);
    }
  );

  socket.on('rooms:get', () => {
    socket.emit('rooms:list', roomManager.getPublicRoomList());
  });

  socket.on('room:create', (payload: CreateRoomPayload, ack?: (res: unknown) => void) => {
    const result = roomManager.createRoom(socket, payload);
    ack?.(result);
  });

  socket.on('room:join', (payload: JoinRoomPayload, ack?: (res: unknown) => void) => {
    const result = roomManager.joinRoom(socket, payload);
    ack?.(result);
  });

  socket.on('room:leave', () => {
    roomManager.leaveCurrentRoom(socket);
  });

  socket.on('room:ready', () => {
    roomManager.toggleReady(socket);
  });

  socket.on('room:team', (team: 'red' | 'blue' | 'green' | 'yellow') => {
    roomManager.switchTeam(socket, team);
  });

  socket.on('room:settings', (updates) => {
    roomManager.updateSettings(socket, updates);
  });

  socket.on('room:start', (ack?: (res: unknown) => void) => {
    const result = roomManager.startMatch(socket);
    ack?.(result);
  });

  socket.on('game:input', (input: PlayerInput) => {
    roomManager.handlePlayerInput(socket, input);
  });

  socket.on('disconnect', () => {
    roomManager.leaveCurrentRoom(socket);
    // Broadcast updated real online count after socket disconnects
    setTimeout(broadcastOnlineCount, 50);
  });
});

// Serve built production frontend if present (supports running from root or server/ directory)
const clientDistCandidates = [
  path.resolve(process.cwd(), 'client/dist'),
  path.resolve(process.cwd(), '../client/dist'),
];
const clientDistPath = clientDistCandidates.find((p) => fs.existsSync(p));
if (clientDistPath) {
  app.use(express.static(clientDistPath, { maxAge: '1h' }));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/socket.io')) return next();
    res.sendFile(path.join(clientDistPath, 'index.html'));
  });
}

server.listen(PORT, '0.0.0.0', () => {
  const ips = getLanAddresses();
  const joinPort = clientDistPath ? PORT : 5173;
  console.log(`IRIS BOMBER server running at http://localhost:${PORT}`);
  if (ips.length > 0) {
    console.log(`LAN/VPN Play URLs (for friends): ${ips.map((ip) => `http://${ip}:${joinPort}`).join(', ')}`);
  }
});
