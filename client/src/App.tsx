import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import {
  ALL_MAP_IDS,
  CHARACTERS,
  DEFAULT_COSMETICS,
  getCharacterById,
  getRankTier,
  type CosmeticLoadout,
  type GameState,
  type LeaderboardEntry,
  type MatchConfig,
  type MatchParticipantConfig,
  type MatchResult,
  type RoomInfo,
  type UserProfile,
} from '@iris-bomber/shared';
import {
  Gift,
  KeyRound,
  LogIn,
  Package,
  Palette,
  Play,
  PlusCircle,
  Settings,
  ShieldAlert,
  Sparkles,
  Trophy,
  User,
  Users,
  X,
} from 'lucide-react';
import { soundManager } from './audio/SoundManager';
import { AdminModal } from './components/AdminModal';
import { fetchOnlineAvatarProfile } from './avatar-studio/services/onlineAvatarSync';
import { grantDemoTestingCoins } from './avatar-studio/services/shopService';
import { wardrobeService } from './avatar-studio/services/wardrobeService';
import { AuthModal } from './components/AuthModal';
import { CharacterSelect } from './components/CharacterSelect';
import { ChatModal } from './components/ChatModal';
import { CustomizeView } from './components/CustomizeView';
import { GameView } from './components/GameView';
import { ItemDropsView } from './components/ItemDropsView';
import { EventsModal } from './components/EventsModal';
import { MultiplayerView } from './components/MultiplayerView';
import {
  PlayerProfileModal,
  type InspectablePlayerProfile,
} from './components/PlayerProfileModal';
import { ProfileView } from './components/ProfileView';
import { RankedView } from './components/RankedView';
import { SettingsView } from './components/SettingsView';
import { SinglePlayerSetup } from './components/SinglePlayerSetup';
import { CharacterPreviewCanvas } from './game/CharacterPreviewCanvas';
import { HeroFramedPreview } from './game/HeroFramedPreview';
import {
  getLocalPlayerEquippedForCharacter,
  notifyBakedAvatarsUpdated,
  setActiveAvatarLocalPlayerId,
} from './game/avatarSpriteRegistry';
import { useLanguage } from './i18n/LanguageContext';
import { LanguageSwitcher } from './components/LanguageSwitcher';
import {
  HERO_FRAME_OPTIONS,
  getSavedHeroFrame,
  saveHeroFrame,
  type HeroFrameId,
} from './services/heroFrameSettings';
import {
  clearSavedToken,
  fetchAccountProfile,
  fetchLeaderboard,
  getSavedToken,
  loadGuestProfile,
  purchaseAccountCharacter,
  recordAccountMatchStats,
  saveAccountProfile,
  saveGuestProfile,
} from './services/api';
import { multiplayerService } from './services/multiplayer';

const LazyAvatarStudioPage = lazy(() =>
  import('./avatar-studio/pages/AvatarStudioPage').then((m) => ({
    default: m.AvatarStudioPage,
  }))
);

type Screen =
  | 'menu'
  | 'avatar_studio'
  | 'single_player'
  | 'ranked'
  | 'items'
  | 'multiplayer_browse'
  | 'multiplayer_create'
  | 'multiplayer_join'
  | 'character'
  | 'customize'
  | 'profile'
  | 'settings'
  | 'game_local'
  | 'game_online';

export const App: React.FC = () => {
  const { language, t } = useLanguage();
  const [screen, setScreen] = useState<Screen>(() => {
    if (typeof window !== 'undefined' && window.location.pathname === '/avatar-studio') {
      return 'avatar_studio';
    }
    return 'menu';
  });

  const closeAvatarStudio = useCallback(() => {
    if (typeof window !== 'undefined' && window.location.pathname === '/avatar-studio') {
      window.history.pushState({}, '', '/');
    }
    notifyBakedAvatarsUpdated();
    setWalletTick((v) => v + 1);
    setScreen('menu');
  }, []);

  useEffect(() => {
    const onPopState = () => {
      if (window.location.pathname === '/avatar-studio') {
        setScreen('avatar_studio');
      } else {
        setScreen((curr) => (curr === 'avatar_studio' ? 'menu' : curr));
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);
  const [heroFrame, setHeroFrame] = useState<HeroFrameId>(() => getSavedHeroFrame());
  const [profile, setProfile] = useState<UserProfile>(() => loadGuestProfile());
  const openAvatarStudio = useCallback(() => {
    if (profile.role !== 'admin') {
      soundManager.playMenuClick();
      return;
    }
    soundManager.playMenuClick();
    if (typeof window !== 'undefined' && window.location.pathname !== '/avatar-studio') {
      window.history.pushState({}, '', '/avatar-studio');
    }
    setScreen('avatar_studio');
  }, [profile.role]);
  useEffect(() => {
    setActiveAvatarLocalPlayerId(profile.id);
    if (!CHARACTERS.some((c) => c.id === profile.selectedCharacterId)) {
      const fallbackCharId = CHARACTERS[0].id;
      const normalized = { ...profile, selectedCharacterId: fallbackCharId };
      setProfile(normalized);
      if (profile.isGuest) {
        saveGuestProfile(normalized);
      }
    }
  }, [profile]);
  const [topFive, setTopFive] = useState<LeaderboardEntry[]>([]);
  const [onlineCount, setOnlineCount] = useState<number>(1);
  const [showChatModal, setShowChatModal] = useState(false);
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [showQuickPlayModal, setShowQuickPlayModal] = useState(false);
  const [showOwnedCharactersOnly, setShowOwnedCharactersOnly] = useState(false);
  const [onlineSeconds, setOnlineSeconds] = useState(0);
  const [claimedOnlineTiers, setClaimedOnlineTiers] = useState<number[]>([]);
  const [showOnlineRewardModal, setShowOnlineRewardModal] = useState(false);

  const getUtcDateKey = () => new Date().toISOString().slice(0, 10);

  useEffect(() => {
    const key = `iris_bomber_online_reward_${profile.id}_${getUtcDateKey()}`;
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw);
        setOnlineSeconds(Number(parsed.seconds) || 0);
        setClaimedOnlineTiers(Array.isArray(parsed.claimed) ? parsed.claimed : []);
      } else {
        setOnlineSeconds(0);
        setClaimedOnlineTiers([]);
      }
    } catch {
      setOnlineSeconds(0);
      setClaimedOnlineTiers([]);
    }
  }, [profile.id]);

  useEffect(() => {
    const timer = setInterval(() => {
      const dateKey = getUtcDateKey();
      const storageKey = `iris_bomber_online_reward_${profile.id}_${dateKey}`;
      setOnlineSeconds((prev) => {
        const next = prev + 1;
        if (next === 600 || next === 1800 || next === 3600) {
          soundManager.playPowerUp();
        }
        try {
          const raw = localStorage.getItem(storageKey);
          const cur = raw ? JSON.parse(raw) : { claimed: [] };
          localStorage.setItem(storageKey, JSON.stringify({ seconds: next, claimed: cur.claimed ?? [] }));
        } catch {
          // ignore
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [profile.id]);

  const handleClaimOnlineTier = (minutes: number) => {
    if (onlineSeconds < minutes * 60 || claimedOnlineTiers.includes(minutes)) return;
    soundManager.playPowerUp();
    const nextClaimed = [...claimedOnlineTiers, minutes];
    setClaimedOnlineTiers(nextClaimed);
    const storageKey = `iris_bomber_online_reward_${profile.id}_${getUtcDateKey()}`;
    try {
      localStorage.setItem(storageKey, JSON.stringify({ seconds: onlineSeconds, claimed: nextClaimed }));
    } catch {
      // ignore
    }
    const w = wardrobeService.load(profile.id);
    wardrobeService.save({ ...w, demoCoins: (w.demoCoins ?? 0) + 20 });
    setWalletTick((v) => v + 1);
  };
  const [onlineMatchState, setOnlineMatchState] = useState<'idle' | 'searching' | 'timeout'>('idle');
  const [onlineMatchMode, setOnlineMatchMode] = useState<'normal' | 'ranked'>('normal');
  const [matchSeconds, setMatchSeconds] = useState(0);

  useEffect(() => {
    if (onlineMatchState !== 'searching') return;
    const interval = setInterval(() => {
      setMatchSeconds((prev) => {
        if (prev + 1 >= 600) {
          setOnlineMatchState('timeout');
          return 600;
        }
        return prev + 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [onlineMatchState]);

  const startOnlineRandomMatch = (mode: 'normal' | 'ranked') => {
    soundManager.playMenuClick();
    setOnlineMatchMode(mode);
    setMatchSeconds(0);
    setOnlineMatchState('searching');
  };
  const [showRedeemModal, setShowRedeemModal] = useState(false);
  const [showEventsModal, setShowEventsModal] = useState(false);
  const [redeemCode, setRedeemCode] = useState('');
  const [redeemStatus, setRedeemStatus] = useState<{ text: string; ok: boolean } | null>(null);
  const [inspectedPlayer, setInspectedPlayer] = useState<InspectablePlayerProfile | null>(null);
  const [walletTick, setWalletTick] = useState(0);
  const [characterNotice, setCharacterNotice] = useState<string | null>(null);

  const handleHeroFrameChange = (next: HeroFrameId) => {
    setHeroFrame(next);
    saveHeroFrame(next);
  };
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [showAuthModal, setShowAuthModal] = useState(true);
  const [showTitleCover, setShowTitleCover] = useState(true);
  const [loadingOverlay, setLoadingOverlay] = useState(false);

  // Persist per-account purchasedCharacters, last selectedCharacterId, and cosmetics in localStorage
  // so they survive Render Free Tier server restarts.
  useEffect(() => {
    if (!profile?.id) return;
    try {
      const key = `iris_bomber_user_cache_${profile.id}`;
      const prevRaw = localStorage.getItem(key);
      const prev = prevRaw ? JSON.parse(prevRaw) : {};
      const mergedPurchased = Array.from(
        new Set([...(prev.purchasedCharacters ?? []), ...(profile.purchasedCharacters ?? [])])
      );
      localStorage.setItem(
        key,
        JSON.stringify({
          purchasedCharacters: mergedPurchased,
          selectedCharacterId: profile.selectedCharacterId,
          cosmetics: profile.cosmetics,
        })
      );
    } catch {
      // ignore storage errors
    }
  }, [profile]);
  const isFirstScreenRender = React.useRef(true);

  useEffect(() => {
    if (isFirstScreenRender.current) {
      isFirstScreenRender.current = false;
      return;
    }
    setLoadingOverlay(true);
    const timer = setTimeout(() => setLoadingOverlay(false), 3000);
    return () => clearTimeout(timer);
  }, [screen]);

  // Local match state
  const [localMatch, setLocalMatch] = useState<{
    config: MatchConfig;
    participants: MatchParticipantConfig[];
    localPlayerId: string;
  } | null>(null);

  // Online multiplayer state
  const [currentRoom, setCurrentRoom] = useState<RoomInfo | null>(null);
  const [onlineState, setOnlineState] = useState<GameState | null>(null);

  // Restore logged-in account on initial load & fetch Top 5 leaderboard
  useEffect(() => {
    fetchLeaderboard()
      .then((list) => setTopFive(list))
      .catch(() => {});
  }, [screen]);

  useEffect(() => {
    if (!authToken) return;
    fetchAccountProfile(authToken)
      .then((acc) => {
        setProfile(acc);
        return fetchOnlineAvatarProfile();
      })
      .then(() => setWalletTick((v) => v + 1))
      .catch(() => {
        clearSavedToken();
        setAuthToken(null);
      });
  }, [authToken]);

  // Listen for real-time online player count from server
  useEffect(() => {
    const offCount = multiplayerService.onOnlineCount((count) => {
      setOnlineCount(Math.max(1, count));
    });
    multiplayerService.requestOnlineCount();
    return () => {
      offCount();
    };
  }, []);

  // Listen for online match start & live state snapshots
  useEffect(() => {
    const offStart = multiplayerService.onGameStarted((initialState) => {
      setOnlineState(initialState);
      setScreen('game_online');
    });
    const offState = multiplayerService.onGameState((snapshot) => {
      setOnlineState(snapshot);
    });
    return () => {
      offStart();
      offState();
    };
  }, []);

  const persistProfileUpdates = async (updates: {
    selectedCharacterId?: string;
    cosmetics?: CosmeticLoadout;
    isProfilePublic?: boolean;
  }) => {
    const next: UserProfile = {
      ...profile,
      selectedCharacterId: updates.selectedCharacterId ?? profile.selectedCharacterId,
      cosmetics: updates.cosmetics ?? profile.cosmetics,
      isProfilePublic:
        typeof updates.isProfilePublic === 'boolean'
          ? updates.isProfilePublic
          : profile.isProfilePublic,
    };
    setProfile(next);

    if (profile.isGuest || !authToken) {
      saveGuestProfile(next);
    } else {
      try {
        const saved = await saveAccountProfile(authToken, updates);
        setProfile(saved);
      } catch {
        // Keep optimistic UI state
      }
    }
  };

  const handleMatchFinished = useCallback(
    async (result: MatchResult, localPlayerId: string) => {
      const me = result.rankings.find((r) => r.playerId === localPlayerId);
      if (!me) return;

      const won =
        !result.isDraw &&
        (result.winningTeam !== 'none'
          ? me.team === result.winningTeam
          : result.winnerId === localPlayerId);

      const rpDelta = won ? 35 : -10;
      const earnedCoins =
        (won ? 200 : 60) + me.kills * 40 + me.blocksDestroyed * 5 + me.powerUpsCollected * 10;

      // Credit earned match coins directly into the local 3D Avatar Studio wallet (and server DB when logged in)
      const currentAvatarWallet = wardrobeService.load(profile.id);
      grantDemoTestingCoins(currentAvatarWallet, earnedCoins);
      setWalletTick((v) => v + 1);

      if (profile.isGuest || !authToken) {
        const currentRp = profile.stats.rankPoints ?? 1000;
        const updated: UserProfile = {
          ...profile,
          stats: {
            matchesPlayed: profile.stats.matchesPlayed + 1,
            wins: profile.stats.wins + (won ? 1 : 0),
            kills: profile.stats.kills + me.kills,
            blocksDestroyed: profile.stats.blocksDestroyed + me.blocksDestroyed,
            powerUpsCollected: profile.stats.powerUpsCollected + me.powerUpsCollected,
            rankPoints: Math.max(0, currentRp + rpDelta),
          },
        };
        setProfile(updated);
        saveGuestProfile(updated);
      } else {
        try {
          const updated = await recordAccountMatchStats(authToken, {
            won,
            kills: me.kills,
            blocksDestroyed: me.blocksDestroyed,
            powerUpsCollected: me.powerUpsCollected,
            rankPointsDelta: rpDelta,
          });
          setProfile(updated);
        } catch {
          // ignore network hiccup
        }
      }
    },
    [profile, authToken]
  );

  const handlePurchaseCharacter = async (
    characterId: string
  ): Promise<{ ok: true } | { ok: false; error: string }> => {
    const charDef = CHARACTERS.find((c) => c.id === characterId);
    if (!charDef) {
      return { ok: false, error: 'ไม่พบตัวละครนี้ในระบบ' };
    }
    const owned = profile.purchasedCharacters ?? [];
    if (owned.includes(charDef.id)) {
      return { ok: false, error: 'คุณเป็นเจ้าของตัวละครนี้อยู่แล้ว' };
    }

    if (!profile.isGuest && authToken) {
      try {
        const res = await purchaseAccountCharacter(authToken, charDef.id);
        const wallet = wardrobeService.load(profile.id);
        wardrobeService.save({ ...wallet, demoCoins: res.goldCoins });
        setProfile(res.profile);
        setCharacterNotice(null);
        setWalletTick((v) => v + 1);
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'ไม่สามารถซื้อตัวละครได้',
        };
      }
    }

    // Guest Mode local Gold Coin purchase
    const wallet = wardrobeService.load(profile.id);
    if (wallet.demoCoins < charDef.priceGold) {
      return {
        ok: false,
        error: `เหรียญทองไม่เพียงพอ (ต้องการ ${charDef.priceGold} เหรียญทอง)`,
      };
    }
    wardrobeService.save({
      ...wallet,
      demoCoins: wallet.demoCoins - charDef.priceGold,
    });
    const nextPurchased = Array.from(new Set([...owned, charDef.id]));
    const updated: UserProfile = {
      ...profile,
      selectedCharacterId: charDef.id,
      purchasedCharacters: nextPurchased,
      unlockedCharacters: nextPurchased,
    };
    setProfile(updated);
    saveGuestProfile(updated);
    setCharacterNotice(null);
    setWalletTick((v) => v + 1);
    return { ok: true };
  };

  const requireOwnedCharacter = (onAllowed: () => void) => {
    const owned = profile.purchasedCharacters ?? [];
    if (!owned.includes(profile.selectedCharacterId)) {
      if (owned.length > 0) {
        persistProfileUpdates({ selectedCharacterId: owned[0] });
        onAllowed();
        return;
      }
      soundManager.playMenuClick();
      setCharacterNotice(
        language === 'th'
          ? '🪙 กรุณาเลือกซื้อตัวละครก่อนลงสนาม! (ตัวละครพื้นฐาน 50 เหรียญทอง • ตัวละคร 3D 100 เหรียญทอง)'
          : language === 'zh'
          ? '🪙 请先购买一名出战角色！(基础角色 50 金币 • 3D 角色 100 金币)'
          : '🪙 Please purchase a character first! (Basic: 50 Gold • 3D: 100 Gold)'
      );
      setScreen('character');
      return;
    }
    onAllowed();
  };

  const handleQuickPlay = () => {
    const owned = profile.purchasedCharacters ?? [];
    if (!owned.includes(profile.selectedCharacterId)) {
      requireOwnedCharacter(() => {});
      return;
    }
    soundManager.playMenuClick();
    setShowQuickPlayModal(true);
  };

  const launchQuickPlayMatch = (playerCount: 4 | 8) => {
    soundManager.playMenuClick();
    setShowQuickPlayModal(false);
    const randomMap = ALL_MAP_IDS[Math.floor(Math.random() * ALL_MAP_IDS.length)];
    const otherChars = CHARACTERS.filter((c) => c.id !== profile.selectedCharacterId);
    const botCount = playerCount - 1;

    const participants: MatchParticipantConfig[] = [
      {
        id: profile.id,
        name: profile.username,
        characterId: profile.selectedCharacterId,
        team: 'none',
        isBot: false,
        cosmetics: { ...profile.cosmetics },
        avatarEquipped: getLocalPlayerEquippedForCharacter(
          profile.id,
          profile.selectedCharacterId
        ),
      },
      ...Array.from({ length: botCount }, (_, idx) => {
        const c = otherChars[idx % otherChars.length];
        return {
          id: `bot_${idx + 1}`,
          name: `${c.name} AI`,
          characterId: c.id,
          team: 'none' as const,
          isBot: true,
          aiDifficulty: 'normal' as const,
          cosmetics: { ...DEFAULT_COSMETICS },
        };
      }),
    ];

    setLocalMatch({
      config: {
        mode: playerCount === 8 ? 'ffa_8' : 'ffa_4',
        mapId: randomMap,
        maxPlayers: playerCount,
        botCount,
        aiDifficulty: 'normal',
        friendlyFire: false,
        enableHearts: true,
        matchDurationSeconds: 180,
      },
      participants,
      localPlayerId: profile.id,
    });
    setScreen('game_local');
  };

  const handleLogout = () => {
    soundManager.playMenuClick();
    clearSavedToken();
    setAuthToken(null);
    setProfile(loadGuestProfile());
  };

  // Route screens
  if (screen === 'game_local' && localMatch) {
    return (
      <GameView
        localMatch={localMatch}
        onMatchFinished={handleMatchFinished}
        onExit={() => setScreen('menu')}
      />
    );
  }

  if (screen === 'game_online' && onlineState) {
    return (
      <GameView
        onlineState={onlineState}
        onlineLocalPlayerId={multiplayerService.getSocketId()}
        onOnlineInput={(input) => multiplayerService.sendInput(input)}
        onOnlineRematch={() => {
          if (currentRoom?.hostId === multiplayerService.getSocketId()) {
            multiplayerService.startMatch();
          } else {
            setScreen('multiplayer_browse');
          }
        }}
        onMatchFinished={handleMatchFinished}
        onExit={() => setScreen('multiplayer_browse')}
      />
    );
  }

  if (screen === 'single_player') {
    return (
      <SinglePlayerSetup
        profile={profile}
        onBack={() => setScreen('menu')}
        onStartMatch={(config, participants) => {
          setLocalMatch({ config, participants, localPlayerId: profile.id });
          setScreen('game_local');
        }}
        onCreateOnlineRoom={() => setScreen('multiplayer_create')}
      />
    );
  }

  if (screen === 'ranked') {
    return (
      <RankedView
        profile={profile}
        onBack={() => setScreen('menu')}
        onStartRankedMatch={(config, participants) => {
          setLocalMatch({ config, participants, localPlayerId: profile.id });
          setScreen('game_local');
        }}
      />
    );
  }

  if (screen === 'items') {
    return <ItemDropsView onBack={() => setScreen('menu')} />;
  }

  if (
    screen === 'multiplayer_browse' ||
    screen === 'multiplayer_create' ||
    screen === 'multiplayer_join'
  ) {
    return (
      <MultiplayerView
        profile={profile}
        initialTab={
          screen === 'multiplayer_create'
            ? 'create'
            : screen === 'multiplayer_join'
            ? 'join'
            : 'browse'
        }
        currentRoom={currentRoom}
        onRoomChange={setCurrentRoom}
        onBack={() => {
          if (currentRoom) {
            multiplayerService.leaveRoom();
            setCurrentRoom(null);
          }
          setScreen('menu');
        }}
      />
    );
  }

  if (screen === 'character') {
    const liveGold = wardrobeService.load(profile.id).demoCoins;
    void walletTick;
    return (
      <CharacterSelect
        profile={profile}
        goldCoins={liveGold}
        heroFrame={heroFrame}
        ownedOnly={showOwnedCharactersOnly}
        noticeMessage={characterNotice}
        onChangeHeroFrame={handleHeroFrameChange}
        onSelectCharacter={(characterId) => {
          if ((profile.purchasedCharacters ?? []).includes(characterId)) {
            setCharacterNotice(null);
            persistProfileUpdates({ selectedCharacterId: characterId });
          }
        }}
        onPurchaseCharacter={handlePurchaseCharacter}
        onOpenAvatarStudio={openAvatarStudio}
        onBack={() => {
          setCharacterNotice(null);
          setScreen('menu');
        }}
      />
    );
  }

  if (screen === 'customize') {
    return (
      <CustomizeView
        profile={profile}
        onSaveCosmetics={(cosmetics) => persistProfileUpdates({ cosmetics })}
        onBack={() => setScreen('menu')}
      />
    );
  }

  if (screen === 'profile') {
    return (
      <ProfileView
        profile={profile}
        heroFrame={heroFrame}
        onToggleProfilePublic={(isPublic) => persistProfileUpdates({ isProfilePublic: isPublic })}
        onOpenAuth={() => setShowAuthModal(true)}
        onLogout={handleLogout}
        onBack={() => setScreen('menu')}
      />
    );
  }

  if (screen === 'settings') {
    return <SettingsView onBack={() => setScreen('menu')} />;
  }

  if (screen === 'avatar_studio' && profile.role === 'admin') {
    return (
      <Suspense
        fallback={
          <div
            style={{
              minHeight: '100vh',
              display: 'grid',
              placeItems: 'center',
              background: '#060a1f',
              color: '#fde047',
              fontFamily: 'Kanit, Nunito, sans-serif',
              fontSize: '1.2rem',
              fontWeight: 800,
            }}
          >
            ✦ กำลังเปิด 3D AVATAR STUDIO...
          </div>
        }
      >
        <LazyAvatarStudioPage
          playerId={profile.id}
          playerName={profile.username}
          isGuest={profile.isGuest}
          onOpenAuth={() => setShowAuthModal(true)}
          onBackToMainMenu={closeAvatarStudio}
        />
        {showOnlineRewardModal && (
        <div
          className="overlay-modal"
          style={{ position: 'fixed', zIndex: 120 }}
          onClick={() => setShowOnlineRewardModal(false)}
        >
          <div
            className="panel"
            style={{ padding: 22, maxWidth: 400, width: '92%', textAlign: 'center' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ margin: 0, color: '#fde047', fontSize: '1.15rem' }}>
                🕰 รางวัลออนไลน์ประจำวัน
              </h3>
              <button className="btn btn-ghost btn-sm" onClick={() => setShowOnlineRewardModal(false)}>
                <X size={16} />
              </button>
            </div>
            <div style={{ fontSize: '0.82rem', color: '#94a3b8', marginBottom: 14 }}>
              เวลาออนไลน์วันนี้: <b style={{ color: '#fde047' }}>{Math.floor(onlineSeconds / 60)} นาที {onlineSeconds % 60} วินาที</b>
              <br />
              (รีเซ็ตใหม่ทุกวันเวลา 00:00 น. UTC)
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {[10, 30, 60].map((min) => {
                const ready = onlineSeconds >= min * 60;
                const claimed = claimedOnlineTiers.includes(min);
                return (
                  <div
                    key={min}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '10px 14px',
                      borderRadius: 10,
                      background: 'rgba(15, 23, 42, 0.75)',
                      border: ready && !claimed ? '1px solid #facc15' : '1px solid rgba(255,255,255,0.12)',
                    }}
                  >
                    <div style={{ textAlign: 'left' }}>
                      <div style={{ fontWeight: 700, color: '#f8fafc' }}>ออนไลน์ครบ {min} นาที</div>
                      <div style={{ fontSize: '0.8rem', color: '#facc15' }}>🪙 รับทอง +20</div>
                    </div>
                    <button
                      type="button"
                      className={`btn btn-sm ${claimed ? 'btn-ghost' : ready ? 'btn-gold' : 'btn-ghost'}`}
                      disabled={!ready || claimed}
                      onClick={() => handleClaimOnlineTier(min)}
                    >
                      {claimed ? 'รับแล้ว ✓' : ready ? 'รับรางวัล' : `รออีก ${Math.max(1, Math.ceil((min * 60 - onlineSeconds) / 60))} น.`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Antique Circular Clock Widget (Top Right) */}
      <button
        type="button"
        onClick={() => {
          soundManager.playMenuClick();
          setShowOnlineRewardModal(true);
        }}
        title="รางวัลออนไลน์ตามเวลา"
        style={{
          position: 'fixed',
          top: 76,
          right: 20,
          zIndex: 90,
          width: 74,
          height: 74,
          borderRadius: '50%',
          background: 'radial-gradient(circle at 35% 30%, #451a03, #1c1917 75%)',
          border: '3px solid #d97706',
          outline: '2px solid #fde047',
          boxShadow: '0 4px 20px rgba(217, 119, 6, 0.55)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#fef3c7',
          cursor: 'pointer',
        }}
      >
        <span style={{ fontSize: '1.15rem', lineHeight: 1 }}>🕰</span>
        <span style={{ fontSize: '0.72rem', fontWeight: 900, marginTop: 2 }}>
          {String(Math.floor(onlineSeconds / 60)).padStart(2, '0')}:
          {String(onlineSeconds % 60).padStart(2, '0')}
        </span>
        {[10, 30, 60].some((m) => onlineSeconds >= m * 60 && !claimedOnlineTiers.includes(m)) && (
          <span
            style={{
              position: 'absolute',
              top: -4,
              right: -4,
              width: 18,
              height: 18,
              borderRadius: '50%',
              background: '#ef4444',
              color: '#fff',
              fontSize: '0.68rem',
              fontWeight: 900,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              border: '2px solid #fff',
            }}
          >
            !
          </span>
        )}
      </button>

      {showQuickPlayModal && (
        <div
          className="overlay-modal"
          style={{ position: 'fixed', zIndex: 105 }}
          onClick={() => {
            setOnlineMatchState('idle');
            setShowQuickPlayModal(false);
          }}
        >
          <div
            className="panel"
            style={{ padding: 24, maxWidth: 960, width: '95%', textAlign: 'center' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h3 style={{ fontSize: '1.35rem', color: '#fde047', margin: 0 }}>
                {language === 'th' ? 'เลือกโหมดการเล่น (เล่นทันที)' : 'Quick Play Mode'}
              </h3>
              <button
                className="btn btn-ghost btn-sm"
                style={{ padding: 6 }}
                onClick={() => {
                  setOnlineMatchState('idle');
                  setShowQuickPlayModal(false);
                }}
              >
                <X size={16} />
              </button>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
                gap: 16,
                textAlign: 'center',
              }}
            >
              {/* ช่องที่ 1: เล่นกับบอท (ไม่ลงแรงค์) */}
              <div
                style={{
                  padding: 16,
                  borderRadius: 12,
                  background: 'rgba(15, 23, 42, 0.72)',
                  border: '1px solid rgba(56, 189, 248, 0.3)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}
              >
                <div style={{ fontWeight: 800, color: '#38bdf8', fontSize: '1.05rem' }}>
                  🤖 เล่นกับบอท (ไม่ลงแรงค์)
                </div>
                <button
                  className="game-button primary"
                  style={{ width: '100%', padding: '12px 14px' }}
                  onClick={() => launchQuickPlayMatch(4)}
                >
                  <Users size={18} />
                  <span>โหมด บอท 4 คน (Bot 4 Players)</span>
                </button>
                <button
                  className="game-button cyan"
                  style={{ width: '100%', padding: '12px 14px' }}
                  onClick={() => launchQuickPlayMatch(8)}
                >
                  <Users size={18} />
                  <span>โหมด บอท 8 คน (Bot 8 Players)</span>
                </button>
              </div>

              {/* ช่องที่ 2: ตัวเดิม */}
              <div
                style={{
                  padding: 16,
                  borderRadius: 12,
                  background: 'rgba(15, 23, 42, 0.72)',
                  border: '1px solid rgba(250, 204, 21, 0.35)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}
              >
                <div style={{ fontWeight: 800, color: '#fde047', fontSize: '1.05rem' }}>
                  ⚡ เลือกจำนวนผู้เล่น (เล่นทันที)
                </div>
                <button
                  className="game-button primary"
                  style={{ width: '100%', padding: '12px 14px' }}
                  onClick={() => launchQuickPlayMatch(4)}
                >
                  <Users size={18} />
                  <span>{language === 'th' ? 'โหมด 4 คน (4 Players)' : '4 Players Battle'}</span>
                </button>
                <button
                  className="game-button cyan"
                  style={{ width: '100%', padding: '12px 14px' }}
                  onClick={() => launchQuickPlayMatch(8)}
                >
                  <Users size={18} />
                  <span>{language === 'th' ? 'โหมด 8 คน (8 Players)' : '8 Players Battle'}</span>
                </button>
              </div>

              {/* ช่องที่ 3: สุ่มผู้เล่นออนไลน์ (ไม่เอาบอท) */}
              <div
                style={{
                  padding: 16,
                  borderRadius: 12,
                  background: 'rgba(15, 23, 42, 0.72)',
                  border: '1px solid rgba(74, 222, 128, 0.35)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}
              >
                <div style={{ fontWeight: 800, color: '#4ade80', fontSize: '1.05rem' }}>
                  🌐 สุ่มผู้เล่นออนไลน์ (ไม่เอาบอท)
                </div>
                {onlineMatchState === 'idle' && (
                  <>
                    <button
                      className="game-button primary"
                      style={{ width: '100%', padding: '12px 14px' }}
                      onClick={() => startOnlineRandomMatch('normal')}
                    >
                      <Users size={18} />
                      <span>โหมด สุ่มปกติ (ไม่ลงแรงค์)</span>
                    </button>
                    <button
                      className="game-button gold"
                      style={{ width: '100%', padding: '12px 14px' }}
                      onClick={() => startOnlineRandomMatch('ranked')}
                    >
                      <Trophy size={18} />
                      <span>สุ่ม ลงแรงค์ (จัดอันดับ)</span>
                    </button>
                  </>
                )}
                {onlineMatchState === 'searching' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '8px 0' }}>
                    <div style={{ color: '#4ade80', fontWeight: 700 }}>
                      กำลังสุ่มหาผู้เล่นออนไลน์ ({onlineMatchMode === 'ranked' ? 'ลงแรงค์' : 'สุ่มปกติ'})...
                    </div>
                    <div style={{ fontSize: '1.3rem', fontWeight: 900, color: '#fde047' }}>
                      ⏱ {String(Math.floor(matchSeconds / 60)).padStart(2, '0')}:
                      {String(matchSeconds % 60).padStart(2, '0')} / 10:00
                    </div>
                    <button
                      className="btn btn-ghost btn-sm"
                      onClick={() => setOnlineMatchState('idle')}
                    >
                      ยกเลิกการสุ่ม
                    </button>
                  </div>
                )}
                {onlineMatchState === 'timeout' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '8px 0' }}>
                    <div style={{ color: '#fca5a5', fontWeight: 700, fontSize: '0.9rem' }}>
                      ⚠ เกิน 10 นาทีแล้ว ไม่พบผู้เล่นออนไลน์ กรุณากดสุ่มใหม่อีกครั้ง
                    </div>
                    <button
                      className="game-button primary"
                      style={{ width: '100%', padding: '10px 14px' }}
                      onClick={() => startOnlineRandomMatch(onlineMatchMode)}
                    >
                      กดสุ่มใหม่
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {showEventsModal && (
        <EventsModal
          authToken={authToken}
          onClose={() => setShowEventsModal(false)}
          onRequireLogin={() => setShowAuthModal(true)}
          onCoinsUpdated={(newCoins) => {
            const w = wardrobeService.load(profile.id);
            wardrobeService.save({ ...w, demoCoins: newCoins });
            setProfile((p) => ({ ...p }));
          }}
        />
      )}

      {showRedeemModal && (
        <div
          className="overlay-modal"
          style={{ position: 'fixed', zIndex: 105 }}
          onClick={() => setShowRedeemModal(false)}
        >
          <div
            className="panel"
            style={{ padding: 24, maxWidth: 400, width: '100%' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ fontSize: '1.25rem', color: '#fde047', margin: 0 }}>
                <Gift size={18} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                {language === 'th' ? 'กรอกคีย์รับรางวัล' : 'Redeem Reward Key'}
              </h3>
              <button className="btn btn-ghost btn-sm" style={{ padding: 6 }} onClick={() => setShowRedeemModal(false)}>
                <X size={16} />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!authToken) {
                  setRedeemStatus({ text: 'กรุณาเข้าสู่ระบบก่อนใช้คีย์รางวัล', ok: false });
                  return;
                }
                const res = await fetch('/api/keys/redeem', {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${authToken}`,
                  },
                  body: JSON.stringify({ code: redeemCode }),
                });
                const data = (await res.json().catch(() => ({}))) as {
                  ok?: boolean;
                  rewardCoins?: number;
                  goldCoins?: number;
                  error?: string;
                };
                if (res.ok && data.ok) {
                  soundManager.playVictory();
                  const w = wardrobeService.load(profile.id);
                  wardrobeService.save({ ...w, demoCoins: data.goldCoins ?? w.demoCoins });
                  setWalletTick((v) => v + 1);
                  setRedeemCode('');
                  setRedeemStatus({
                    text: `รับรางวัล +${data.rewardCoins?.toLocaleString()} เหรียญทองสำเร็จ!`,
                    ok: true,
                  });
                } else {
                  setRedeemStatus({ text: data.error || 'ไม่สามารถใช้คีย์ได้', ok: false });
                }
              }}
              style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
            >
              <input
                className="input"
                placeholder="เช่น IRIS-XXXXXX"
                value={redeemCode}
                onChange={(e) => setRedeemCode(e.target.value)}
              />
              {redeemStatus && (
                <div style={{ color: redeemStatus.ok ? '#86efac' : '#fca5a5', fontSize: '0.84rem', fontWeight: 700 }}>
                  {redeemStatus.text}
                </div>
              )}
              <button type="submit" className="btn btn-gold">
                {language === 'th' ? 'ยืนยันรับของรางวัล' : 'Redeem'}
              </button>
            </form>
          </div>
        </div>
      )}

      {showAdminModal && profile.role === 'admin' && authToken && (
        <AdminModal
          authToken={authToken}
          onOpenAvatarStudio={openAvatarStudio}
          onWalletUpdated={() => setWalletTick((v) => v + 1)}
          onClose={() => setShowAdminModal(false)}
        />
      )}

      {showAuthModal && (
          <AuthModal
            onClose={() => setShowAuthModal(false)}
            onSuccess={(accProfile, token) => {
              let mergedProfile = accProfile;
              try {
                const raw = localStorage.getItem(`iris_bomber_user_cache_${accProfile.id}`);
                if (raw) {
                  const cached = JSON.parse(raw);
                  const mergedPurchased = Array.from(
                    new Set([...(accProfile.purchasedCharacters ?? []), ...(cached.purchasedCharacters ?? [])])
                  );
                  mergedProfile = {
                    ...accProfile,
                    purchasedCharacters: mergedPurchased,
                    unlockedCharacters: mergedPurchased,
                    selectedCharacterId: cached.selectedCharacterId || accProfile.selectedCharacterId,
                    cosmetics: cached.cosmetics || accProfile.cosmetics,
                  };
                }
              } catch {
                // ignore
              }
              setProfile(mergedProfile);
              setAuthToken(token);
              setShowAuthModal(false);
            }}
            onContinueGuest={() => setShowAuthModal(false)}
          />
        )}
      </Suspense>
    );
  }

  if (loadingOverlay) {
    return (
      <div
        style={{
          position: 'fixed',
          inset: 0,
          backgroundImage: 'url(/assets/branding/cover3.png)',
          backgroundSize: 'contain',
          backgroundRepeat: 'no-repeat',
          backgroundPosition: 'center',
          backgroundColor: '#050816',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'flex-end',
          paddingBottom: '7vh',
          zIndex: 2500,
        }}
      >
        <div
          style={{
            padding: '12px 28px',
            borderRadius: 999,
            background: 'rgba(6, 10, 28, 0.82)',
            border: '1px solid rgba(56, 189, 248, 0.45)',
            color: '#f8fafc',
            fontWeight: 700,
            fontSize: '1.05rem',
            boxShadow: '0 8px 28px rgba(0, 0, 0, 0.55)',
          }}
        >
          ⏳ กำลังโหลด...
        </div>
      </div>
    );
  }

  if (showTitleCover) {
    return (
      <div
        style={{
          position: 'fixed',
          inset: 0,
          backgroundImage: 'url(/assets/branding/cover2.png)',
          backgroundSize: 'contain',
          backgroundRepeat: 'no-repeat',
          backgroundPosition: 'center',
          backgroundColor: '#050816',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'flex-end',
          paddingBottom: '8vh',
          zIndex: 2000,
        }}
      >
        <style>{`
          @keyframes irisPlayBtnFloat {
            0%, 100% { transform: translateY(0) scale(1); }
            50% { transform: translateY(-5px) scale(1.04); }
          }
        `}</style>
        <button
          type="button"
          className="game-button gold"
          style={{
            position: 'absolute',
            top: '52%',
            padding: '18px 60px',
            fontSize: '1.55rem',
            fontWeight: 900,
            borderRadius: 999,
            border: '3px solid #ffffff',
            outline: '4px solid #ea580c',
            boxShadow: '0 0 0 7px rgba(15, 23, 42, 0.75), 0 0 36px rgba(250, 204, 21, 0.9)',
            animation: 'irisPlayBtnFloat 2.2s ease-in-out infinite',
            cursor: 'pointer',
          }}
          onClick={() => {
            soundManager.playMenuClick();
            setShowTitleCover(false);
          }}
        >
          ▶ เล่นเกมส์
        </button>
      </div>
    );
  }

  const ownedCharacterIds = profile.purchasedCharacters ?? [];
  const ownedCharacters = CHARACTERS.filter((c) => ownedCharacterIds.includes(c.id));
  const isCurrentCharOwned = ownedCharacterIds.includes(profile.selectedCharacterId);
  const activeChar = getCharacterById(profile.selectedCharacterId);
  const cycleCharacter = (delta: number) => {
    soundManager.playMenuClick();
    if (ownedCharacters.length === 0) {
      setCharacterNotice(
        language === 'th'
          ? '🪙 เลือกหมวดหมู่และซื้อตัวละครที่ต้องการเพื่อนำมาใช้สลับลงเล่นได้เลย!'
          : '🪙 Choose a category and buy characters to switch between them!'
      );
      setScreen('character');
      return;
    }
    const curIdx = Math.max(
      0,
      ownedCharacters.findIndex((c) => c.id === activeChar.id)
    );
    const nextIdx = (curIdx + delta + ownedCharacters.length) % ownedCharacters.length;
    persistProfileUpdates({ selectedCharacterId: ownedCharacters[nextIdx].id });
  };
  const toggleFullscreen = () => {
    soundManager.playMenuClick();
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };
  const playerLevel = Math.max(1, 1 + Math.floor(profile.stats.matchesPlayed / 3));
  void walletTick;
  const playerCoins = wardrobeService.load(profile.id).demoCoins;
  const playerGems = Math.floor((profile.stats.rankPoints ?? 1000) / 20);

  // Premium RGB Lobby Main Menu (IRIS_BOMBER_UI_RGB integrated with full game engine)
  return (
    <div className="rgb-lobby-root">
      <div className="ambient ambient-a" />
      <div className="ambient ambient-b" />
      <div className="stars" />

      {/* RGB Topbar */}
      <header className="rgb-topbar">
        <div className="brand-mini">
          <span className="brand-orb">✦</span>
          <span>
            IRIS <b>BOMBER</b>
          </span>
        </div>

        <button
          className="player-chip"
          onClick={() => {
            soundManager.playMenuClick();
            setScreen('profile');
          }}
        >
          <div className="avatar-small">
            <CharacterPreviewCanvas
              characterId={profile.selectedCharacterId}
              cosmetics={profile.cosmetics}
              size={40}
              animateWalk={false}
            />
          </div>
          <div>
            <strong>{profile.username}</strong>
            <small>
              ✦ Lv.{playerLevel} • {profile.isGuest ? t.guest : t.account}
            </small>
          </div>
        </button>

        <div className="wallet">
          <div className="currency" title="Coins">
            <span className="coin">◉</span>
            <b>{playerCoins.toLocaleString()}</b>
          </div>
          <div className="currency" title="Rank Gems">
            <span className="gem">◆</span>
            <b>{playerGems.toLocaleString()}</b>
          </div>
        </div>

        <nav className="topnav">
          <button className="nav-pill active" onClick={() => soundManager.playMenuClick()}>
            🏠 <span>{language === 'th' ? 'หน้าหลัก' : language === 'zh' ? '主页' : 'Home'}</span>
          </button>
          <button
            className="nav-pill"
            onClick={() => {
              soundManager.playMenuClick();
              setScreen('ranked');
            }}
          >
            🏆 <span>{language === 'th' ? 'อันดับ' : language === 'zh' ? '排位' : 'Ranked'}</span>
          </button>
          <button
            className="nav-pill"
            onClick={() => {
              soundManager.playMenuClick();
              setShowChatModal(true);
            }}
          >
            💬 <span>{language === 'th' ? 'แชต' : language === 'zh' ? '聊天' : 'Chat'}</span>
          </button>
          <button
            className="nav-pill"
            onClick={() => {
              soundManager.playMenuClick();
              setScreen('items');
            }}
          >
            🎁 <span>{language === 'th' ? 'ไอเทมดรอป' : language === 'zh' ? '掉落道具' : 'Items'}</span>
          </button>
          <button
            className="nav-pill"
            onClick={() => {
              soundManager.playMenuClick();
              setShowEventsModal(true);
            }}
          >
            🎉 <span>{language === 'th' ? 'กิจกรรม' : language === 'zh' ? '活动' : 'Events'}</span>
          </button>
          <button
            className="nav-pill"
            onClick={() => {
              soundManager.playMenuClick();
              setScreen('settings');
            }}
          >
            ⚙ <span>{t.settings}</span>
          </button>
        </nav>

        <LanguageSwitcher />

        {profile.isGuest && (
          <button
            className="btn btn-cyan btn-sm"
            onClick={() => {
              soundManager.playMenuClick();
              setShowAuthModal(true);
            }}
          >
            <LogIn size={15} /> {t.login}
          </button>
        )}

        <button className="icon-btn" onClick={toggleFullscreen} title="Fullscreen">
          ⛶
        </button>
      </header>

      {/* Main Hero Panel + Top 5 Ranked */}
      <main className="rgb-shell">
        <section className="hero-panel glass-frame">
          {/* Left: Official Logo + 3D Orbit Hero Showcase */}
          <div className="character-card">
            <img
              src="/assets/branding/logo.png"
              alt="IRIS BOMBER"
              className="iris-logo-img"
              style={{ maxWidth: 184, marginBottom: 0 }}
            />

            <div className="showcase">
              <div className="orbit orbit-one" />
              <div className="orbit orbit-two" />
              <span className="spark spark-one">✦</span>
              <span className="spark spark-two">✧</span>
              <div style={{ position: 'relative', zIndex: 2 }}>
                <HeroFramedPreview
                  characterId={profile.selectedCharacterId}
                  cosmetics={profile.cosmetics}
                  frameSetting={heroFrame}
                  width={172}
                  heroScale={1.92}
                  animateWalk={true}
                />
              </div>
            </div>

            <h2>
              {activeChar.name} – {activeChar.title}
            </h2>
            <div className="character-meta">
              {t.wins}: <b>{profile.stats.wins}</b> <span>•</span> {t.matches}:{' '}
              <b>{profile.stats.matchesPlayed}</b> <span>•</span>{' '}
              <b>{profile.stats.rankPoints ?? 1000} RP</b>
            </div>

            <div className="character-switch">
              <button onClick={() => cycleCharacter(-1)} aria-label="Previous Hero">
                ‹
              </button>
              <span>
                {language === 'th'
                  ? 'เปลี่ยนตัวละคร'
                  : language === 'zh'
                  ? '切换角色'
                  : 'Switch Hero'}
              </span>
              <button onClick={() => cycleCharacter(1)} aria-label="Next Hero">
                ›
              </button>
            </div>
          </div>

          {/* Right: 3D RGB Menu Buttons */}
          <div className="menu-area">
            <div className="welcome-line">
              <span className="live-dot" />
              <span>
                {language === 'th'
                  ? 'ยินดีต้อนรับสู่สนามประลอง'
                  : language === 'zh'
                  ? '欢迎来到竞技场'
                  : 'Welcome to the Arena'}
              </span>
              <b>{profile.username}</b>
            </div>

            {/* Top Primary Row: Split into Quick Play + Ranked */}
            <div className="button-grid two">
              <button className="game-button primary" onClick={handleQuickPlay}>
                <Play size={22} />
                <span>{language === 'th' ? 'เล่นทันที' : language === 'zh' ? '立即开始' : 'QUICK PLAY'}</span>
              </button>
              <button
                className="game-button primary ranked-hero-btn"
                onClick={() => {
                  requireOwnedCharacter(() => {
                    soundManager.playMenuClick();
                    setScreen('ranked');
                  });
                }}
              >
                <Trophy size={22} />
                <span>
                  {language === 'th' ? 'แรงค์' : language === 'zh' ? '排位赛' : 'RANKED'}
                </span>
                <span className="btn-arrow">»</span>
              </button>
            </div>

            {/* Create Room + Join Room + Item Drops + Redeem Key */}
            <div className="button-grid two">
              <button
                className="game-button green"
                onClick={() => {
                  requireOwnedCharacter(() => {
                    soundManager.playMenuClick();
                    setScreen('single_player');
                  });
                }}
              >
                <PlusCircle size={19} /> {t.createRoom}
              </button>
              <button
                className="game-button dark"
                onClick={() => {
                  requireOwnedCharacter(() => {
                    soundManager.playMenuClick();
                    setScreen('multiplayer_join');
                  });
                }}
              >
                <KeyRound size={19} /> {t.joinRoom}
              </button>
              <button
                className="game-button purple"
                onClick={() => {
                  soundManager.playMenuClick();
                  setScreen('items');
                }}
              >
                <Package size={18} />{' '}
                {language === 'th' ? 'ไอเทมดรอป' : language === 'zh' ? '掉落道具' : 'ITEM DROPS'}
              </button>
              <button
                className="game-button cyan"
                onClick={() => {
                  soundManager.playMenuClick();
                  setRedeemStatus(null);
                  setShowRedeemModal(true);
                }}
              >
                <Gift size={18} />{' '}
                {language === 'th' ? 'ใช้คีย์รางวัล' : language === 'zh' ? '兑换礼包码' : 'REDEEM KEY'}
              </button>
            </div>

            <div className="button-grid three">
              <button
                className="game-button outline compact"
                onClick={() => {
                  soundManager.playMenuClick();
                  setScreen('customize');
                }}
              >
                <Palette size={15} /> {t.customize}
              </button>
              <button
                className="game-button outline compact"
                onClick={() => {
                  soundManager.playMenuClick();
                  setScreen('profile');
                }}
              >
                <User size={15} /> {t.profile}
              </button>
              <button
                className="game-button outline compact"
                onClick={() => {
                  soundManager.playMenuClick();
                  const idx = HERO_FRAME_OPTIONS.findIndex((f) => f.id === heroFrame);
                  const next = HERO_FRAME_OPTIONS[(idx + 1) % HERO_FRAME_OPTIONS.length];
                  handleHeroFrameChange(next.id);
                }}
              >
                <Sparkles size={15} />{' '}
                {language === 'th' ? 'เปลี่ยนกรอบตัวละคร' : language === 'zh' ? '更换展示框' : 'Hero Frame'}
              </button>
            </div>

            {/* Admin-Only Controls: Admin Panel & Avatar Studio */}
            {profile.role === 'admin' && authToken && (
              <div className="button-grid two">
                <button
                  className="game-button gold"
                  style={{ minHeight: 42 }}
                  onClick={() => {
                    soundManager.playMenuClick();
                    setShowAdminModal(true);
                  }}
                >
                  <ShieldAlert size={18} />
                  <span>ADMIN PANEL</span>
                </button>
                <button
                  className="game-button gold"
                  style={{ minHeight: 42 }}
                  onClick={openAvatarStudio}
                >
                  <Sparkles size={18} />
                  <span>AVATAR STUDIO</span>
                </button>
              </div>
            )}

            <div className="quick-stats">
              <div>
                <span className="stat-icon">⚡</span>
                <span>
                  <b>{language === 'th' ? 'เซิร์ฟเวอร์' : language === 'zh' ? '服务器' : 'Server'}</b>
                  <small>
                    <i className="live-dot" />{' '}
                    {language === 'th' ? 'ออนไลน์' : language === 'zh' ? '在线' : 'Online'}
                  </small>
                </span>
              </div>
              <div>
                <span className="stat-icon">👥</span>
                <span>
                  <b>{language === 'th' ? 'ตัวละคร' : language === 'zh' ? '英雄数量' : 'Heroes'}</b>
                  <small>{CHARACTERS.length} Heroes</small>
                </span>
              </div>
              <div>
                <span className="stat-icon">🗺</span>
                <span>
                  <b>{language === 'th' ? 'แผนที่' : language === 'zh' ? '地图数量' : 'Arenas'}</b>
                  <small>{ALL_MAP_IDS.length} Maps</small>
                </span>
              </div>
            </div>

            <div className="button-grid two" style={{ marginTop: 12 }}>
              <button
                className="game-button outline compact"
                onClick={() => {
                  soundManager.playMenuClick();
                  setShowOwnedCharactersOnly(true);
                  setScreen('character');
                }}
              >
                <Users size={15} /> {t.character}
              </button>
              <button
                type="button"
                className="game-button gold compact"
                style={{
                  fontWeight: 900,
                  background: 'linear-gradient(135deg, #facc15, #ea580c)',
                  color: '#0f172a',
                }}
                onClick={() => {
                  soundManager.playMenuClick();
                  setShowOwnedCharactersOnly(false);
                  setScreen('character');
                }}
              >
                🪙{' '}
                {language === 'th'
                  ? `ซื้อตัวละครลงเล่น (เริ่มต้น 50 เหรียญทอง)`
                  : language === 'zh'
                  ? '购买出战角色 (50 金币起)'
                  : 'Buy Fighter (From 50 Gold)'}
              </button>
            </div>
          </div>
        </section>

        {/* Top 5 Ranked Leaderboard */}
        {topFive.length > 0 && (
          <section className="rgb-leaderboard glass-frame">
            <div className="section-heading">
              <div>
                <span style={{ fontSize: 22 }}>🏆</span>
                <h2>
                  {language === 'th'
                    ? 'โปรไฟล์ผู้เล่นสถิติสูงสุด 5 อันดับ'
                    : language === 'zh'
                    ? '最高战绩前 5 名玩家'
                    : 'Top 5 Highest-Stat Players'}
                </h2>
                <small>(TOP 5 RANKED)</small>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <span
                  className="badge badge-green"
                  style={{
                    fontSize: '0.82rem',
                    padding: '6px 14px',
                    textTransform: 'none',
                    letterSpacing: '0.01em',
                  }}
                >
                  <i className="live-dot" />
                  {language === 'th'
                    ? `คนออนไลน์จริง: ${onlineCount} คน`
                    : language === 'zh'
                    ? `当前实时在线: ${onlineCount} 人`
                    : `Online Now: ${onlineCount}`}
                </span>
                <button
                  className="view-all"
                  onClick={() => {
                    soundManager.playMenuClick();
                    setScreen('ranked');
                  }}
                >
                  {language === 'th'
                    ? 'ดูอันดับ & ลงแรงค์ »'
                    : language === 'zh'
                    ? '进入排位赛 »'
                    : 'Open Ranked »'}
                </button>
              </div>
            </div>

            <div className="rank-list">
              {topFive.map((p) => {
                const tier = getRankTier(p.rankPoints);
                return (
                  <button
                    key={p.id}
                    className={`rank-card ${p.rank <= 3 ? `rank-${p.rank}` : ''}`}
                    onClick={() => {
                      soundManager.playMenuClick();
                      setInspectedPlayer({
                        id: p.id,
                        username: p.username,
                        characterId: p.characterId,
                        rank: p.rank,
                        rankPoints: p.rankPoints,
                        wins: p.wins,
                        matchesPlayed: p.matchesPlayed,
                        kills: p.kills,
                        winRate: p.winRate,
                        isProfilePublic: p.isProfilePublic !== false,
                      });
                    }}
                  >
                    <div className="rank-medal">{p.rank}</div>
                    <div className="rank-avatar">
                      <CharacterPreviewCanvas characterId={p.characterId} size={38} animateWalk={false} />
                    </div>
                    <div className="rank-info">
                      <strong>{p.username}</strong>
                      <b style={{ color: tier.color }}>{p.rankPoints.toLocaleString()} RP</b>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        <footer className="rgb-footer">
          <span>© 2026 IRIS BOMBER</span>
          <span>
            พัฒนาโดย <b>กัมพล ด้วงเผือก (ทีมงาน Iris Thailand)</b>
          </span>
          <span className="footer-status">
            <i className="live-dot" /> ALL SYSTEMS NORMAL
          </span>
        </footer>
      </main>

      {inspectedPlayer && (
        <PlayerProfileModal
          player={inspectedPlayer}
          onClose={() => setInspectedPlayer(null)}
        />
      )}

      {showChatModal && (
        <ChatModal
          profile={profile}
          onInspectPlayer={(p) => setInspectedPlayer(p)}
          onClose={() => setShowChatModal(false)}
        />
      )}

      {showOnlineRewardModal && (
        <div
          className="overlay-modal"
          style={{ position: 'fixed', zIndex: 120 }}
          onClick={() => setShowOnlineRewardModal(false)}
        >
          <div
            className="panel"
            style={{ padding: 22, maxWidth: 400, width: '92%', textAlign: 'center' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ margin: 0, color: '#fde047', fontSize: '1.15rem' }}>
                🕰 รางวัลออนไลน์ประจำวัน
              </h3>
              <button className="btn btn-ghost btn-sm" onClick={() => setShowOnlineRewardModal(false)}>
                <X size={16} />
              </button>
            </div>
            <div style={{ fontSize: '0.82rem', color: '#94a3b8', marginBottom: 14 }}>
              เวลาออนไลน์วันนี้: <b style={{ color: '#fde047' }}>{Math.floor(onlineSeconds / 60)} นาที {onlineSeconds % 60} วินาที</b>
              <br />
              (รีเซ็ตใหม่ทุกวันเวลา 00:00 น. UTC)
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {[10, 30, 60].map((min) => {
                const ready = onlineSeconds >= min * 60;
                const claimed = claimedOnlineTiers.includes(min);
                return (
                  <div
                    key={min}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '10px 14px',
                      borderRadius: 10,
                      background: 'rgba(15, 23, 42, 0.75)',
                      border: ready && !claimed ? '1px solid #facc15' : '1px solid rgba(255,255,255,0.12)',
                    }}
                  >
                    <div style={{ textAlign: 'left' }}>
                      <div style={{ fontWeight: 700, color: '#f8fafc' }}>ออนไลน์ครบ {min} นาที</div>
                      <div style={{ fontSize: '0.8rem', color: '#facc15' }}>🪙 รับทอง +20</div>
                    </div>
                    <button
                      type="button"
                      className={`btn btn-sm ${claimed ? 'btn-ghost' : ready ? 'btn-gold' : 'btn-ghost'}`}
                      disabled={!ready || claimed}
                      onClick={() => handleClaimOnlineTier(min)}
                    >
                      {claimed ? 'รับแล้ว ✓' : ready ? 'รับรางวัล' : `รออีก ${Math.max(1, Math.ceil((min * 60 - onlineSeconds) / 60))} น.`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Antique Circular Clock Widget (Top Right) */}
      <button
        type="button"
        onClick={() => {
          soundManager.playMenuClick();
          setShowOnlineRewardModal(true);
        }}
        title="รางวัลออนไลน์ตามเวลา"
        style={{
          position: 'fixed',
          top: 76,
          right: 20,
          zIndex: 90,
          width: 74,
          height: 74,
          borderRadius: '50%',
          background: 'radial-gradient(circle at 35% 30%, #451a03, #1c1917 75%)',
          border: '3px solid #d97706',
          outline: '2px solid #fde047',
          boxShadow: '0 4px 20px rgba(217, 119, 6, 0.55)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#fef3c7',
          cursor: 'pointer',
        }}
      >
        <span style={{ fontSize: '1.15rem', lineHeight: 1 }}>🕰</span>
        <span style={{ fontSize: '0.72rem', fontWeight: 900, marginTop: 2 }}>
          {String(Math.floor(onlineSeconds / 60)).padStart(2, '0')}:
          {String(onlineSeconds % 60).padStart(2, '0')}
        </span>
        {[10, 30, 60].some((m) => onlineSeconds >= m * 60 && !claimedOnlineTiers.includes(m)) && (
          <span
            style={{
              position: 'absolute',
              top: -4,
              right: -4,
              width: 18,
              height: 18,
              borderRadius: '50%',
              background: '#ef4444',
              color: '#fff',
              fontSize: '0.68rem',
              fontWeight: 900,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              border: '2px solid #fff',
            }}
          >
            !
          </span>
        )}
      </button>

      {showQuickPlayModal && (
        <div
          className="overlay-modal"
          style={{ position: 'fixed', zIndex: 105 }}
          onClick={() => {
            setOnlineMatchState('idle');
            setShowQuickPlayModal(false);
          }}
        >
          <div
            className="panel"
            style={{ padding: 24, maxWidth: 960, width: '95%', textAlign: 'center' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h3 style={{ fontSize: '1.35rem', color: '#fde047', margin: 0 }}>
                {language === 'th' ? 'เลือกโหมดการเล่น (เล่นทันที)' : 'Quick Play Mode'}
              </h3>
              <button
                className="btn btn-ghost btn-sm"
                style={{ padding: 6 }}
                onClick={() => {
                  setOnlineMatchState('idle');
                  setShowQuickPlayModal(false);
                }}
              >
                <X size={16} />
              </button>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
                gap: 16,
                textAlign: 'center',
              }}
            >
              {/* ช่องที่ 1: เล่นกับบอท (ไม่ลงแรงค์) */}
              <div
                style={{
                  padding: 16,
                  borderRadius: 12,
                  background: 'rgba(15, 23, 42, 0.72)',
                  border: '1px solid rgba(56, 189, 248, 0.3)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}
              >
                <div style={{ fontWeight: 800, color: '#38bdf8', fontSize: '1.05rem' }}>
                  🤖 เล่นกับบอท (ไม่ลงแรงค์)
                </div>
                <button
                  className="game-button primary"
                  style={{ width: '100%', padding: '12px 14px' }}
                  onClick={() => launchQuickPlayMatch(4)}
                >
                  <Users size={18} />
                  <span>โหมด บอท 4 คน (Bot 4 Players)</span>
                </button>
                <button
                  className="game-button cyan"
                  style={{ width: '100%', padding: '12px 14px' }}
                  onClick={() => launchQuickPlayMatch(8)}
                >
                  <Users size={18} />
                  <span>โหมด บอท 8 คน (Bot 8 Players)</span>
                </button>
              </div>

              {/* ช่องที่ 2: ตัวเดิม */}
              <div
                style={{
                  padding: 16,
                  borderRadius: 12,
                  background: 'rgba(15, 23, 42, 0.72)',
                  border: '1px solid rgba(250, 204, 21, 0.35)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}
              >
                <div style={{ fontWeight: 800, color: '#fde047', fontSize: '1.05rem' }}>
                  ⚡ เลือกจำนวนผู้เล่น (เล่นทันที)
                </div>
                <button
                  className="game-button primary"
                  style={{ width: '100%', padding: '12px 14px' }}
                  onClick={() => launchQuickPlayMatch(4)}
                >
                  <Users size={18} />
                  <span>{language === 'th' ? 'โหมด 4 คน (4 Players)' : '4 Players Battle'}</span>
                </button>
                <button
                  className="game-button cyan"
                  style={{ width: '100%', padding: '12px 14px' }}
                  onClick={() => launchQuickPlayMatch(8)}
                >
                  <Users size={18} />
                  <span>{language === 'th' ? 'โหมด 8 คน (8 Players)' : '8 Players Battle'}</span>
                </button>
              </div>

              {/* ช่องที่ 3: สุ่มผู้เล่นออนไลน์ (ไม่เอาบอท) */}
              <div
                style={{
                  padding: 16,
                  borderRadius: 12,
                  background: 'rgba(15, 23, 42, 0.72)',
                  border: '1px solid rgba(74, 222, 128, 0.35)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}
              >
                <div style={{ fontWeight: 800, color: '#4ade80', fontSize: '1.05rem' }}>
                  🌐 สุ่มผู้เล่นออนไลน์ (ไม่เอาบอท)
                </div>
                {onlineMatchState === 'idle' && (
                  <>
                    <button
                      className="game-button primary"
                      style={{ width: '100%', padding: '12px 14px' }}
                      onClick={() => startOnlineRandomMatch('normal')}
                    >
                      <Users size={18} />
                      <span>โหมด สุ่มปกติ (ไม่ลงแรงค์)</span>
                    </button>
                    <button
                      className="game-button gold"
                      style={{ width: '100%', padding: '12px 14px' }}
                      onClick={() => startOnlineRandomMatch('ranked')}
                    >
                      <Trophy size={18} />
                      <span>สุ่ม ลงแรงค์ (จัดอันดับ)</span>
                    </button>
                  </>
                )}
                {onlineMatchState === 'searching' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '8px 0' }}>
                    <div style={{ color: '#4ade80', fontWeight: 700 }}>
                      กำลังสุ่มหาผู้เล่นออนไลน์ ({onlineMatchMode === 'ranked' ? 'ลงแรงค์' : 'สุ่มปกติ'})...
                    </div>
                    <div style={{ fontSize: '1.3rem', fontWeight: 900, color: '#fde047' }}>
                      ⏱ {String(Math.floor(matchSeconds / 60)).padStart(2, '0')}:
                      {String(matchSeconds % 60).padStart(2, '0')} / 10:00
                    </div>
                    <button
                      className="btn btn-ghost btn-sm"
                      onClick={() => setOnlineMatchState('idle')}
                    >
                      ยกเลิกการสุ่ม
                    </button>
                  </div>
                )}
                {onlineMatchState === 'timeout' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '8px 0' }}>
                    <div style={{ color: '#fca5a5', fontWeight: 700, fontSize: '0.9rem' }}>
                      ⚠ เกิน 10 นาทีแล้ว ไม่พบผู้เล่นออนไลน์ กรุณากดสุ่มใหม่อีกครั้ง
                    </div>
                    <button
                      className="game-button primary"
                      style={{ width: '100%', padding: '10px 14px' }}
                      onClick={() => startOnlineRandomMatch(onlineMatchMode)}
                    >
                      กดสุ่มใหม่
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {showEventsModal && (
        <EventsModal
          authToken={authToken}
          onClose={() => setShowEventsModal(false)}
          onRequireLogin={() => setShowAuthModal(true)}
          onCoinsUpdated={(newCoins) => {
            const w = wardrobeService.load(profile.id);
            wardrobeService.save({ ...w, demoCoins: newCoins });
            setProfile((p) => ({ ...p }));
          }}
        />
      )}

      {showRedeemModal && (
        <div
          className="overlay-modal"
          style={{ position: 'fixed', zIndex: 105 }}
          onClick={() => setShowRedeemModal(false)}
        >
          <div
            className="panel"
            style={{ padding: 24, maxWidth: 400, width: '100%' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ fontSize: '1.25rem', color: '#fde047', margin: 0 }}>
                <Gift size={18} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                {language === 'th' ? 'กรอกคีย์รับรางวัล' : 'Redeem Reward Key'}
              </h3>
              <button className="btn btn-ghost btn-sm" style={{ padding: 6 }} onClick={() => setShowRedeemModal(false)}>
                <X size={16} />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!authToken) {
                  setRedeemStatus({ text: 'กรุณาเข้าสู่ระบบก่อนใช้คีย์รางวัล', ok: false });
                  return;
                }
                const res = await fetch('/api/keys/redeem', {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${authToken}`,
                  },
                  body: JSON.stringify({ code: redeemCode }),
                });
                const data = (await res.json().catch(() => ({}))) as {
                  ok?: boolean;
                  rewardCoins?: number;
                  goldCoins?: number;
                  error?: string;
                };
                if (res.ok && data.ok) {
                  soundManager.playVictory();
                  const w = wardrobeService.load(profile.id);
                  wardrobeService.save({ ...w, demoCoins: data.goldCoins ?? w.demoCoins });
                  setWalletTick((v) => v + 1);
                  setRedeemCode('');
                  setRedeemStatus({
                    text: `รับรางวัล +${data.rewardCoins?.toLocaleString()} เหรียญทองสำเร็จ!`,
                    ok: true,
                  });
                } else {
                  setRedeemStatus({ text: data.error || 'ไม่สามารถใช้คีย์ได้', ok: false });
                }
              }}
              style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
            >
              <input
                className="input"
                placeholder="เช่น IRIS-XXXXXX"
                value={redeemCode}
                onChange={(e) => setRedeemCode(e.target.value)}
              />
              {redeemStatus && (
                <div style={{ color: redeemStatus.ok ? '#86efac' : '#fca5a5', fontSize: '0.84rem', fontWeight: 700 }}>
                  {redeemStatus.text}
                </div>
              )}
              <button type="submit" className="btn btn-gold">
                {language === 'th' ? 'ยืนยันรับของรางวัล' : 'Redeem'}
              </button>
            </form>
          </div>
        </div>
      )}

      {showAdminModal && profile.role === 'admin' && authToken && (
        <AdminModal
          authToken={authToken}
          onOpenAvatarStudio={openAvatarStudio}
          onWalletUpdated={() => setWalletTick((v) => v + 1)}
          onClose={() => setShowAdminModal(false)}
        />
      )}

      {showAuthModal && (
        <AuthModal
          onClose={() => setShowAuthModal(false)}
          onSuccess={(accProfile, token) => {
            setProfile(accProfile);
            setAuthToken(token);
            setShowAuthModal(false);
          }}
          onContinueGuest={() => setShowAuthModal(false)}
        />
      )}
    </div>
  );
};
