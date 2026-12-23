/**
 * Socket.IO Multiplayer Client Service for IRIS BOMBER.
 */
import { io, type Socket } from 'socket.io-client';
import type {
  AIDifficulty,
  ChatChannel,
  ChatMessage,
  CosmeticLoadout,
  GameMode,
  GameState,
  MapSelection,
  PlayerInput,
  RoomInfo,
  TeamId,
  VictoryReactionEvent,
} from '@iris-bomber/shared';

class MultiplayerService {
  private socket: Socket | null = null;

  public connect(): Socket {
    if (!this.socket) {
      this.socket = io('/', {
        transports: ['websocket', 'polling'],
        autoConnect: true,
      });
    } else if (!this.socket.connected) {
      this.socket.connect();
    }
    return this.socket;
  }

  public getSocket(): Socket {
    return this.connect();
  }

  public getSocketId(): string {
    return this.socket?.id ?? '';
  }

  public requestRoomList(): void {
    this.connect().emit('rooms:get');
  }

  public createRoom(payload: {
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
      avatarStudioSummary?: RoomInfo['players'][number]['avatarStudioSummary'];
    };
  }): Promise<{ ok: true; room: RoomInfo } | { ok: false; error: string }> {
    return new Promise((resolve) => {
      const sock = this.connect();
      sock.emit('room:create', payload, (res: { ok: true; room: RoomInfo } | { ok: false; error: string }) => {
        resolve(res ?? { ok: false, error: 'Server did not respond.' });
      });
    });
  }

  public joinRoom(payload: {
    roomIdOrCode: string;
    password?: string;
    player: {
      name: string;
      characterId: string;
      cosmetics: CosmeticLoadout;
      avatarStudioSummary?: RoomInfo['players'][number]['avatarStudioSummary'];
    };
  }): Promise<{ ok: true; room: RoomInfo } | { ok: false; error: string }> {
    return new Promise((resolve) => {
      const sock = this.connect();
      sock.emit('room:join', payload, (res: { ok: true; room: RoomInfo } | { ok: false; error: string }) => {
        resolve(res ?? { ok: false, error: 'Server did not respond.' });
      });
    });
  }

  public leaveRoom(): void {
    this.socket?.emit('room:leave');
  }

  public toggleReady(): void {
    this.socket?.emit('room:ready');
  }

  public switchTeam(team: TeamId): void {
    this.socket?.emit('room:team', team);
  }

  public updateRoomSettings(
    updates: Partial<
      Pick<
        RoomInfo,
        'mode' | 'mapSelection' | 'fillWithBots' | 'aiDifficulty' | 'friendlyFire' | 'enableHearts'
      >
    >
  ): void {
    this.socket?.emit('room:settings', updates);
  }

  public startMatch(): Promise<{ ok: true } | { ok: false; error: string }> {
    return new Promise((resolve) => {
      this.connect().emit('room:start', (res: { ok: true } | { ok: false; error: string }) => {
        resolve(res ?? { ok: false, error: 'Could not start match.' });
      });
    });
  }

  public sendInput(input: PlayerInput): void {
    this.socket?.emit('game:input', input);
  }

  public onRoomsList(cb: (rooms: RoomInfo[]) => void): () => void {
    const s = this.connect();
    s.on('rooms:list', cb);
    return () => s.off('rooms:list', cb);
  }

  public onRoomUpdated(cb: (room: RoomInfo) => void): () => void {
    const s = this.connect();
    s.on('room:updated', cb);
    return () => s.off('room:updated', cb);
  }

  public onGameStarted(cb: (state: GameState) => void): () => void {
    const s = this.connect();
    s.on('game:started', cb);
    return () => s.off('game:started', cb);
  }

  public onGameState(cb: (state: GameState) => void): () => void {
    const s = this.connect();
    s.on('game:state', cb);
    return () => s.off('game:state', cb);
  }

  public requestChatHistory(): void {
    this.connect().emit('chat:get');
  }

  public sendChatMessage(payload: {
    channel: ChatChannel;
    senderId: string;
    senderName: string;
    senderCharacterId: string;
    team?: TeamId;
    text: string;
  }): void {
    this.connect().emit('chat:send', payload);
  }

  public onChatHistory(cb: (history: Record<ChatChannel, ChatMessage[]>) => void): () => void {
    const s = this.connect();
    s.on('chat:history', cb);
    return () => s.off('chat:history', cb);
  }

  public onChatMessage(cb: (msg: ChatMessage) => void): () => void {
    const s = this.connect();
    s.on('chat:message', cb);
    return () => s.off('chat:message', cb);
  }

  public requestOnlineCount(): void {
    this.connect().emit('server:get_online_count');
  }

  public onOnlineCount(cb: (count: number) => void): () => void {
    const s = this.connect();
    s.on('server:online_count', cb);
    return () => s.off('server:online_count', cb);
  }

  public sendReaction(payload: { kind: 'emoji' | 'dance'; value: string; senderName?: string }): void {
    this.connect().emit('room:reaction', payload);
  }

  public onReaction(cb: (ev: VictoryReactionEvent) => void): () => void {
    const s = this.connect();
    s.on('room:reaction', cb);
    return () => s.off('room:reaction', cb);
  }
}

export const multiplayerService = new MultiplayerService();
