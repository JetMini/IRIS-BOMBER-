/**
 * Authoritative Online Multiplayer Room Manager for IRIS BOMBER.
 * Manages lobbies, room codes, passwords, ready states, team assignment,
 * and runs the authoritative GameEngine simulation on the server.
 */
import crypto from 'node:crypto';
import type { Server, Socket } from 'socket.io';
import {
  ALL_MAP_IDS,
  CHARACTERS,
  DEFAULT_COSMETICS,
  GameEngine,
  type AIDifficulty,
  type CosmeticLoadout,
  type GameMode,
  type MapId,
  type MapSelection,
  type MatchParticipantConfig,
  type PlayerInput,
  type RoomInfo,
  type RoomPlayer,
  type TeamId,
} from '@iris-bomber/shared';

interface InternalRoom {
  info: RoomInfo;
  password?: string;
  engine: GameEngine | null;
  tickInterval: ReturnType<typeof setInterval> | null;
  broadcastCounter: number;
}

export interface CreateRoomPayload {
  roomName: string;
  mode: GameMode;
  mapSelection: MapSelection;
  password?: string;
  fillWithBots: boolean;
  aiDifficulty: AIDifficulty;
  friendlyFire: boolean;
  enableHearts: boolean;
  player: {
    name: string;
    characterId: string;
    cosmetics: CosmeticLoadout;
    avatarStudioSummary?: RoomPlayer['avatarStudioSummary'];
  };
}

export interface JoinRoomPayload {
  roomIdOrCode: string;
  password?: string;
  player: {
    name: string;
    characterId: string;
    cosmetics: CosmeticLoadout;
    avatarStudioSummary?: RoomPlayer['avatarStudioSummary'];
  };
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[crypto.randomInt(0, chars.length)];
  }
  return code;
}

function getMaxPlayersForMode(mode: GameMode): number {
  if (mode === 'ffa_8' || mode === 'team_4v4' || mode === 'team_2x4') return 8;
  return 4;
}

function isTeamGameMode(mode: GameMode): boolean {
  return mode === 'team_2v2' || mode === 'team_2x4' || mode === 'team_4v4';
}

function getTeamsForMode(mode: GameMode): TeamId[] {
  if (mode === 'team_2x4') return ['red', 'green', 'blue', 'yellow'];
  return ['red', 'green'];
}

export class RoomManager {
  private rooms = new Map<string, InternalRoom>();
  private socketToRoom = new Map<string, string>();

  constructor(private io: Server) {}

  public getPublicRoomList(): RoomInfo[] {
    return Array.from(this.rooms.values()).map((r) => r.info);
  }

  private broadcastRoomList(): void {
    this.io.emit('rooms:list', this.getPublicRoomList());
  }

  private broadcastRoomUpdate(room: InternalRoom): void {
    this.io.to(room.info.id).emit('room:updated', room.info);
    this.broadcastRoomList();
  }

  public createRoom(
    socket: Socket,
    payload: CreateRoomPayload
  ): { ok: true; room: RoomInfo } | { ok: false; error: string } {
    this.leaveCurrentRoom(socket);

    const id = `room_${crypto.randomUUID().slice(0, 8)}`;
    const code = generateRoomCode();
    const maxPlayers = Math.min(8, getMaxPlayersForMode(payload.mode));
    const isTeamMode = isTeamGameMode(payload.mode);

    const hostPlayer: RoomPlayer = {
      id: socket.id,
      name: (payload.player.name || 'Player').trim().slice(0, 20),
      characterId: payload.player.characterId || 'iris',
      cosmetics: { ...DEFAULT_COSMETICS, ...payload.player.cosmetics },
      avatarStudioSummary: payload.player.avatarStudioSummary,
      team: isTeamMode ? 'red' : 'none',
      ready: true,
      isHost: true,
      isBot: false,
    };

    const room: InternalRoom = {
      info: {
        id,
        code,
        name: (payload.roomName || `${hostPlayer.name}'s Arena`).trim().slice(0, 28),
        hostId: socket.id,
        mode: payload.mode,
        mapSelection: payload.mapSelection || 'random',
        maxPlayers,
        isPrivate: Boolean(payload.password && payload.password.trim().length > 0),
        status: 'waiting',
        aiDifficulty: payload.aiDifficulty || 'normal',
        fillWithBots: payload.fillWithBots ?? true,
        friendlyFire: Boolean(payload.friendlyFire),
        enableHearts: Boolean(payload.enableHearts),
        players: [hostPlayer],
      },
      password: payload.password?.trim() || undefined,
      engine: null,
      tickInterval: null,
      broadcastCounter: 0,
    };

    this.rooms.set(id, room);
    this.socketToRoom.set(socket.id, id);
    socket.join(id);
    this.broadcastRoomList();

    return { ok: true, room: room.info };
  }

  public joinRoom(
    socket: Socket,
    payload: JoinRoomPayload
  ): { ok: true; room: RoomInfo } | { ok: false; error: string } {
    const query = payload.roomIdOrCode.trim();
    const room = Array.from(this.rooms.values()).find(
      (r) => r.info.id === query || r.info.code.toUpperCase() === query.toUpperCase()
    );

    if (!room) return { ok: false, error: 'Room not found. Check the room code and try again.' };
    if (room.info.status === 'in_game') return { ok: false, error: 'Match is already in progress.' };
    if (room.info.players.length >= room.info.maxPlayers) return { ok: false, error: 'Room is full.' };
    if (room.password && room.password !== (payload.password ?? '').trim()) {
      return { ok: false, error: 'Incorrect room password.' };
    }

    this.leaveCurrentRoom(socket);

    const isTeamMode = isTeamGameMode(room.info.mode);
    let team: TeamId = 'none';
    if (isTeamMode) {
      const teams = getTeamsForMode(room.info.mode);
      team = teams.reduce((best, t) => {
        const bestCount = room.info.players.filter((p) => p.team === best).length;
        const currCount = room.info.players.filter((p) => p.team === t).length;
        return currCount < bestCount ? t : best;
      }, teams[0]);
    }

    const newPlayer: RoomPlayer = {
      id: socket.id,
      name: (payload.player.name || 'Player').trim().slice(0, 20),
      characterId: payload.player.characterId || 'iris',
      cosmetics: { ...DEFAULT_COSMETICS, ...payload.player.cosmetics },
      avatarStudioSummary: payload.player.avatarStudioSummary,
      team,
      ready: false,
      isHost: false,
      isBot: false,
    };

    room.info.players.push(newPlayer);
    this.socketToRoom.set(socket.id, room.info.id);
    socket.join(room.info.id);
    this.broadcastRoomUpdate(room);

    return { ok: true, room: room.info };
  }

  public leaveCurrentRoom(socket: Socket): void {
    const roomId = this.socketToRoom.get(socket.id);
    if (!roomId) return;

    this.socketToRoom.delete(socket.id);
    socket.leave(roomId);

    const room = this.rooms.get(roomId);
    if (!room) return;

    room.info.players = room.info.players.filter((p) => p.id !== socket.id);

    if (room.info.players.length === 0) {
      this.stopMatchLoop(room);
      this.rooms.delete(roomId);
      this.broadcastRoomList();
      return;
    }

    // Transfer host if needed
    if (room.info.hostId === socket.id) {
      room.info.hostId = room.info.players[0].id;
      room.info.players[0].isHost = true;
      room.info.players[0].ready = true;
    }

    this.broadcastRoomUpdate(room);
  }

  public toggleReady(socket: Socket): void {
    const room = this.getRoomForSocket(socket.id);
    if (!room || room.info.status !== 'waiting') return;
    const player = room.info.players.find((p) => p.id === socket.id);
    if (!player) return;
    player.ready = !player.ready;
    this.broadcastRoomUpdate(room);
  }

  public switchTeam(socket: Socket, team: TeamId): void {
    const room = this.getRoomForSocket(socket.id);
    if (!room || room.info.status !== 'waiting') return;
    const isTeamMode = isTeamGameMode(room.info.mode);
    if (!isTeamMode || (team !== 'red' && team !== 'blue' && team !== 'green' && team !== 'yellow')) return;

    const player = room.info.players.find((p) => p.id === socket.id);
    if (!player) return;
    player.team = team;
    this.broadcastRoomUpdate(room);
  }

  public updateSettings(
    socket: Socket,
    updates: Partial<
      Pick<
        RoomInfo,
        'mode' | 'mapSelection' | 'fillWithBots' | 'aiDifficulty' | 'friendlyFire' | 'enableHearts'
      >
    >
  ): void {
    const room = this.getRoomForSocket(socket.id);
    if (!room || room.info.hostId !== socket.id || room.info.status !== 'waiting') return;

    if (updates.mode) {
      room.info.mode = updates.mode;
      room.info.maxPlayers = getMaxPlayersForMode(updates.mode);
      const isTeam = isTeamGameMode(updates.mode);
      const teams = getTeamsForMode(updates.mode);
      room.info.players.forEach((p, idx) => {
        p.team = isTeam ? teams[idx % teams.length] : 'none';
      });
    }
    if (updates.mapSelection) room.info.mapSelection = updates.mapSelection;
    if (typeof updates.fillWithBots === 'boolean') room.info.fillWithBots = updates.fillWithBots;
    if (updates.aiDifficulty) room.info.aiDifficulty = updates.aiDifficulty;
    if (typeof updates.friendlyFire === 'boolean') room.info.friendlyFire = updates.friendlyFire;
    if (typeof updates.enableHearts === 'boolean') room.info.enableHearts = updates.enableHearts;

    this.broadcastRoomUpdate(room);
  }

  public startMatch(
    socket: Socket
  ): { ok: true } | { ok: false; error: string } {
    const room = this.getRoomForSocket(socket.id);
    if (!room) return { ok: false, error: 'You are not in a room.' };
    if (room.info.hostId !== socket.id) return { ok: false, error: 'Only the host can start the match.' };

    const notReady = room.info.players.filter((p) => !p.isHost && !p.ready);
    if (notReady.length > 0) {
      return { ok: false, error: 'All players must be ready before starting.' };
    }

    const isTeamMode = isTeamGameMode(room.info.mode);
    const teamsForMode = getTeamsForMode(room.info.mode);
    const participants: MatchParticipantConfig[] = room.info.players.map((p) => ({
      id: p.id,
      name: p.name,
      characterId: p.characterId,
      team: isTeamMode ? p.team : 'none',
      isBot: false,
      cosmetics: p.cosmetics,
      avatarEquipped: p.avatarStudioSummary?.equippedItems,
    }));

    // Fill remaining slots with AI bots if enabled (or ensure at least 2 participants)
    const targetCount = room.info.fillWithBots
      ? room.info.maxPlayers
      : Math.max(2, participants.length);

    let botIndex = 1;
    while (participants.length < targetCount) {
      let team: TeamId = 'none';
      if (isTeamMode) {
        team = teamsForMode.reduce((best, t) => {
          const bestCount = participants.filter((p) => p.team === best).length;
          const currCount = participants.filter((p) => p.team === t).length;
          return currCount < bestCount ? t : best;
        }, teamsForMode[0]);
      }
      const charDef = CHARACTERS[(participants.length + botIndex) % CHARACTERS.length];
      participants.push({
        id: `bot_${botIndex}`,
        name: `${charDef.name} Bot`,
        characterId: charDef.id,
        team,
        isBot: true,
        aiDifficulty: room.info.aiDifficulty,
        cosmetics: { ...DEFAULT_COSMETICS },
      });
      botIndex++;
    }

    const resolvedMap: MapId =
      room.info.mapSelection === 'random'
        ? ALL_MAP_IDS[crypto.randomInt(0, ALL_MAP_IDS.length)]
        : room.info.mapSelection;

    this.stopMatchLoop(room);
    room.info.status = 'in_game';
    room.engine = new GameEngine(
      {
        mode: room.info.mode,
        mapId: resolvedMap,
        maxPlayers: room.info.maxPlayers,
        botCount: participants.filter((p) => p.isBot).length,
        aiDifficulty: room.info.aiDifficulty,
        friendlyFire: room.info.friendlyFire,
        enableHearts: room.info.enableHearts,
        matchDurationSeconds: 180,
        seed: Date.now(),
      },
      participants
    );

    this.broadcastRoomUpdate(room);
    this.io.to(room.info.id).emit('game:started', room.engine.state);

    // Authoritative 30Hz simulation loop & 20Hz state broadcast (low CPU/RAM & smooth over VPN)
    const TICK_MS = 1000 / 30;
    room.broadcastCounter = 0;
    let pendingEvents: GameEngine['state']['events'] = [];

    room.tickInterval = setInterval(() => {
      if (!room.engine) return;
      const events = room.engine.step(TICK_MS / 1000);
      if (events.length > 0) {
        pendingEvents.push(...events);
      }

      room.broadcastCounter++;
      // Broadcast every tick when events occur or match ends, otherwise 15-20Hz cadence
      const shouldBroadcast =
        pendingEvents.length > 0 ||
        room.broadcastCounter % 3 !== 0 ||
        room.engine.state.status === 'finished';

      if (shouldBroadcast) {
        const snapshot = {
          ...room.engine.state,
          events: pendingEvents,
        };
        pendingEvents = [];
        this.io.to(room.info.id).emit('game:state', snapshot);

        if (room.engine.state.status === 'finished') {
          this.stopMatchLoop(room);
          room.engine = null; // Free engine state immediately after match finishes
          room.info.status = 'waiting';
          this.broadcastRoomUpdate(room);
        }
      }
    }, TICK_MS);

    return { ok: true };
  }

  public handlePlayerInput(socket: Socket, input: PlayerInput): void {
    const room = this.getRoomForSocket(socket.id);
    if (!room || !room.engine || room.info.status !== 'in_game') return;
    room.engine.setPlayerInput(socket.id, input);
  }

  public broadcastReaction(
    socket: Socket,
    payload: { kind: 'emoji' | 'dance'; value: string; senderName?: string }
  ): void {
    const room = this.getRoomForSocket(socket.id);
    if (!room) return;
    const player = room.info.players.find((p) => p.id === socket.id);
    const kind = payload?.kind === 'dance' ? 'dance' : 'emoji';
    const value = String(payload?.value ?? '').trim().slice(0, 24);
    if (!value) return;

    this.io.to(room.info.id).emit('room:reaction', {
      id: `react_${crypto.randomUUID().slice(0, 8)}`,
      senderId: socket.id,
      senderName: (player?.name || payload?.senderName || 'Player').slice(0, 20),
      kind,
      value,
    });
  }

  private stopMatchLoop(room: InternalRoom): void {
    if (room.tickInterval) {
      clearInterval(room.tickInterval);
      room.tickInterval = null;
    }
  }

  private getRoomForSocket(socketId: string): InternalRoom | undefined {
    const roomId = this.socketToRoom.get(socketId);
    return roomId ? this.rooms.get(roomId) : undefined;
  }
}
