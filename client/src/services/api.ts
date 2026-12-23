/**
 * Frontend API & Guest Storage Service for IRIS BOMBER.
 * Supports both Guest Mode (localStorage persistence) and Account Mode (Node.js + SQLite API).
 */
import {
  CHARACTERS,
  DEFAULT_COSMETICS,
  type CosmeticLoadout,
  type LeaderboardEntry,
  type UserProfile,
} from '@iris-bomber/shared';

const TOKEN_KEY = 'iris_bomber_token';
const GUEST_KEY = 'iris_bomber_guest_profile';

export function createDefaultGuestProfile(): UserProfile {
  return {
    id: `guest_${Math.random().toString(36).slice(2, 8)}`,
    username: `Guest_${Math.floor(100 + Math.random() * 900)}`,
    isGuest: true,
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
      rankPoints: 1000,
    },
    createdAt: new Date().toISOString(),
  };
}

export function loadGuestProfile(): UserProfile {
  try {
    const raw = localStorage.getItem(GUEST_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as UserProfile;
      const purchased = Array.isArray(parsed.purchasedCharacters)
        ? parsed.purchasedCharacters
        : [];
      return {
        ...createDefaultGuestProfile(),
        ...parsed,
        isGuest: true,
        unlockedCharacters: purchased,
        purchasedCharacters: purchased,
        cosmetics: { ...DEFAULT_COSMETICS, ...parsed.cosmetics },
      };
    }
  } catch {
    // ignore corrupted storage
  }
  const fresh = createDefaultGuestProfile();
  saveGuestProfile(fresh);
  return fresh;
}

export function saveGuestProfile(profile: UserProfile): void {
  try {
    localStorage.setItem(GUEST_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage quota errors
  }
}

export function getSavedToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function clearSavedToken(): void {
  localStorage.removeItem(TOKEN_KEY);
}

async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(path, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export async function registerAccount(
  username: string,
  password: string
): Promise<{ token: string; profile: UserProfile }> {
  const res = await apiRequest<{ token: string; profile: UserProfile }>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
  localStorage.setItem(TOKEN_KEY, res.token);
  return res;
}

export async function loginAccount(
  username: string,
  password: string
): Promise<{ token: string; profile: UserProfile }> {
  const res = await apiRequest<{ token: string; profile: UserProfile }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
  localStorage.setItem(TOKEN_KEY, res.token);
  return res;
}

export async function sendGmailOtp(
  email: string,
  purpose: 'login' | 'register' | 'change_email'
): Promise<{ ok: boolean; message: string; devCode?: string }> {
  return apiRequest<{ ok: boolean; message: string; devCode?: string }>('/api/auth/gmail/send-otp', {
    method: 'POST',
    body: JSON.stringify({ email, purpose }),
  });
}

export async function verifyGmailOtp(params: {
  email: string;
  code: string;
  purpose: 'login' | 'register';
  username?: string;
  password?: string;
}): Promise<{ token: string; profile: UserProfile }> {
  const res = await apiRequest<{ token: string; profile: UserProfile }>('/api/auth/gmail/verify', {
    method: 'POST',
    body: JSON.stringify(params),
  });
  localStorage.setItem(TOKEN_KEY, res.token);
  return res;
}

export async function changeAccountEmail(params: {
  username: string;
  password: string;
  newEmail: string;
  code: string;
}): Promise<{ ok: boolean; token: string; profile: UserProfile }> {
  const res = await apiRequest<{ ok: boolean; token: string; profile: UserProfile }>('/api/auth/change-email', {
    method: 'POST',
    body: JSON.stringify(params),
  });
  localStorage.setItem(TOKEN_KEY, res.token);
  return res;
}

export async function fetchAccountProfile(token: string): Promise<UserProfile> {
  const res = await apiRequest<{ profile: UserProfile }>('/api/profile', { method: 'GET' }, token);
  return res.profile;
}

export async function fetchEventStatus(token: string): Promise<string[]> {
  const res = await apiRequest<{ claimedEvents: string[] }>('/api/events/status', { method: 'GET' }, token);
  return res.claimedEvents;
}

export async function claimEventReward(
  token: string,
  eventId: string
): Promise<{ ok: boolean; rewardCoins: number; goldCoins: number; claimedEvents: string[] }> {
  return apiRequest<{ ok: boolean; rewardCoins: number; goldCoins: number; claimedEvents: string[] }>(
    '/api/events/claim',
    {
      method: 'POST',
      body: JSON.stringify({ eventId }),
    },
    token
  );
}

export async function saveAccountProfile(
  token: string,
  updates: {
    selectedCharacterId?: string;
    cosmetics?: CosmeticLoadout;
    isProfilePublic?: boolean;
  }
): Promise<UserProfile> {
  const res = await apiRequest<{ profile: UserProfile }>(
    '/api/profile',
    {
      method: 'PUT',
      body: JSON.stringify(updates),
    },
    token
  );
  return res.profile;
}

export async function recordAccountMatchStats(
  token: string,
  delta: {
    won: boolean;
    kills: number;
    blocksDestroyed: number;
    powerUpsCollected: number;
    rankPointsDelta?: number;
  }
): Promise<UserProfile> {
  const res = await apiRequest<{ profile: UserProfile }>(
    '/api/profile/stats',
    {
      method: 'POST',
      body: JSON.stringify(delta),
    },
    token
  );
  return res.profile;
}

export async function purchaseAccountCharacter(
  token: string,
  characterId: string
): Promise<{ profile: UserProfile; goldCoins: number }> {
  return apiRequest<{ profile: UserProfile; goldCoins: number }>(
    '/api/characters/purchase',
    {
      method: 'POST',
      body: JSON.stringify({ characterId }),
    },
    token
  );
}

export async function fetchLeaderboard(): Promise<LeaderboardEntry[]> {
  const res = await apiRequest<{ leaderboard: LeaderboardEntry[] }>('/api/leaderboard', {
    method: 'GET',
  });
  return res.leaderboard;
}
