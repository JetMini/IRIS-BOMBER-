import React, { useEffect, useRef, useState } from 'react';
import {
  containsProfanity,
  type ChatChannel,
  type ChatMessage,
  type TeamId,
  type UserProfile,
} from '@iris-bomber/shared';
import { Globe, MessageSquare, Send, Shield, Users, X } from 'lucide-react';
import { soundManager } from '../audio/SoundManager';
import { useLanguage } from '../i18n/LanguageContext';
import { multiplayerService } from '../services/multiplayer';
import type { InspectablePlayerProfile } from './PlayerProfileModal';

interface ChatModalProps {
  profile: UserProfile;
  onInspectPlayer?: (player: InspectablePlayerProfile) => void;
  onClose: () => void;
}

export const ChatModal: React.FC<ChatModalProps> = ({ profile, onInspectPlayer, onClose }) => {
  const { language } = useLanguage();
  const [channel, setChannel] = useState<ChatChannel>('world');
  const [teamColor, setTeamColor] = useState<TeamId>('red');
  const [text, setText] = useState('');
  const [chatWarning, setChatWarning] = useState<string | null>(null);
  const [messages, setMessages] = useState<Record<ChatChannel, ChatMessage[]>>({
    world: [],
    friends: [],
    team: [],
  });
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const offHist = multiplayerService.onChatHistory((hist) => setMessages(hist));
    const offMsg = multiplayerService.onChatMessage((msg) => {
      setMessages((prev) => ({
        ...prev,
        [msg.channel]: [...prev[msg.channel], msg].slice(-50),
      }));
    });
    multiplayerService.requestChatHistory();
    return () => {
      offHist();
      offMsg();
    };
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, channel]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = text.trim();
    if (!clean) return;
    if (containsProfanity(clean)) {
      setChatWarning(
        language === 'th'
          ? '⚠ ห้ามใช้คำหยาบคาย ด่าบุพการี หรือคำลามกอนาจารในช่องแชต!'
          : language === 'zh'
          ? '⚠ 聊天室禁止使用粗俗或侮辱性词汇！'
          : '⚠ Profanity or abusive language is not allowed in chat!'
      );
      return;
    }
    setChatWarning(null);
    soundManager.playMenuClick();
    multiplayerService.sendChatMessage({
      channel,
      senderId: profile.id,
      senderName: profile.username,
      senderCharacterId: profile.selectedCharacterId,
      team: channel === 'team' ? teamColor : undefined,
      text: clean,
    });
    setText('');
  };

  const tabLabels: Record<ChatChannel, string> =
    language === 'th'
      ? { world: 'แชตโลก', friends: 'แชตเพื่อน', team: 'แชตทีม' }
      : language === 'zh'
      ? { world: '世界聊天', friends: '好友聊天', team: '队伍聊天' }
      : { world: 'World Chat', friends: 'Friends Chat', team: 'Team Chat' };

  const currentMsgs = messages[channel] ?? [];

  return (
    <div className="overlay-modal" style={{ position: 'fixed', zIndex: 90 }} onClick={onClose}>
      <div
        className="panel"
        style={{
          padding: 22,
          maxWidth: 560,
          width: '100%',
          height: 'min(620px, 88vh)',
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
          position: 'relative',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <MessageSquare size={20} color="#38bdf8" />
            <h3 style={{ fontSize: '1.35rem', color: '#fde047' }}>
              {language === 'th' ? 'ห้องแชต IRIS BOMBER' : language === 'zh' ? 'IRIS BOMBER 聊天室' : 'IRIS BOMBER Chat'}
            </h3>
          </div>
          <button className="btn btn-ghost btn-sm" style={{ padding: 6 }} onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        {chatWarning && (
          <div
            style={{
              padding: '8px 12px',
              borderRadius: 10,
              background: 'rgba(127, 29, 29, 0.8)',
              border: '1px solid #ef4444',
              color: '#fecaca',
              fontSize: '0.82rem',
              fontWeight: 800,
            }}
          >
            {chatWarning}
          </div>
        )}
        {/* 3 Channel Tabs: World / Friends / Team */}
        <div className="grid-3" style={{ gap: 8 }}>
          <button
            className={`btn btn-sm ${channel === 'world' ? 'btn-cyan' : 'btn-ghost'}`}
            onClick={() => { soundManager.playMenuClick(); setChannel('world'); }}
          >
            <Globe size={15} /> {tabLabels.world}
          </button>
          <button
            className={`btn btn-sm ${channel === 'friends' ? 'btn-green' : 'btn-ghost'}`}
            onClick={() => { soundManager.playMenuClick(); setChannel('friends'); }}
          >
            <Users size={15} /> {tabLabels.friends}
          </button>
          <button
            className={`btn btn-sm ${channel === 'team' ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => { soundManager.playMenuClick(); setChannel('team'); }}
          >
            <Shield size={15} /> {tabLabels.team}
          </button>
        </div>

        {/* Team color selector when inside Team Chat */}
        {channel === 'team' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.8rem', color: '#94a3b8', fontWeight: 700 }}>
              {language === 'th' ? 'ช่องทีม:' : language === 'zh' ? '队伍频道:' : 'Team:'}
            </span>
            {(['red', 'green', 'blue', 'yellow'] as TeamId[]).map((tm) => (
              <button
                key={tm}
                type="button"
                className={`badge ${
                  tm === 'red'
                    ? 'badge-red'
                    : tm === 'green'
                    ? 'badge-green'
                    : tm === 'yellow'
                    ? 'badge-yellow'
                    : 'badge-blue'
                }`}
                style={{
                  cursor: 'pointer',
                  outline: teamColor === tm ? '2px solid #fff' : 'none',
                  padding: '4px 10px',
                }}
                onClick={() => setTeamColor(tm)}
              >
                {tm.toUpperCase()}
              </button>
            ))}
          </div>
        )}

        {/* Messages Feed */}
        <div
          style={{
            flex: 1,
            overflowY: 'auto',
            background: 'rgba(11, 16, 38, 0.72)',
            borderRadius: 14,
            padding: 14,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            border: '1px solid rgba(148,163,184,0.16)',
          }}
        >
          {currentMsgs.map((m) => {
            const isMe = m.senderId === profile.id;
            return (
              <div
                key={m.id}
                style={{
                  alignSelf: isMe ? 'flex-end' : 'flex-start',
                  maxWidth: '82%',
                  background: isMe ? 'rgba(79, 70, 229, 0.45)' : 'rgba(30, 41, 82, 0.85)',
                  border: isMe ? '1px solid rgba(129,140,248,0.6)' : '1px solid rgba(148,163,184,0.18)',
                  borderRadius: 12,
                  padding: '8px 12px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 3, fontSize: '0.76rem' }}>
                  <button
                    type="button"
                    style={{
                      background: 'none',
                      border: 'none',
                      padding: 0,
                      color: isMe ? '#fde047' : '#38bdf8',
                      fontWeight: 800,
                      cursor: 'pointer',
                      textDecoration: 'underline',
                    }}
                    onClick={() => {
                      soundManager.playMenuClick();
                      onInspectPlayer?.({
                        id: m.senderId,
                        username: m.senderName,
                        characterId: m.senderCharacterId || 'kael',
                        rankPoints: isMe ? profile.stats.rankPoints ?? 1000 : 1250,
                        wins: isMe ? profile.stats.wins : 18,
                        matchesPlayed: isMe ? profile.stats.matchesPlayed : 27,
                        kills: isMe ? profile.stats.kills : 46,
                        winRate: isMe
                          ? profile.stats.matchesPlayed > 0
                            ? Math.round((profile.stats.wins / profile.stats.matchesPlayed) * 100)
                            : 0
                          : 67,
                        isProfilePublic: isMe ? profile.isProfilePublic !== false : true,
                      });
                    }}
                  >
                    {m.senderName}
                  </button>
                  {m.team && m.team !== 'none' && (
                    <span
                      className={`badge ${
                        m.team === 'red'
                          ? 'badge-red'
                          : m.team === 'green'
                          ? 'badge-green'
                          : m.team === 'yellow'
                          ? 'badge-yellow'
                          : 'badge-blue'
                      }`}
                      style={{ padding: '1px 6px', fontSize: '0.65rem' }}
                    >
                      {m.team}
                    </span>
                  )}
                </div>
                <div style={{ fontSize: '0.9rem', color: '#f8fafc', wordBreak: 'break-word' }}>
                  {m.text}
                </div>
              </div>
            );
          })}
          <div ref={endRef} />
        </div>

        {/* Input Form */}
        <form onSubmit={handleSend} style={{ display: 'flex', gap: 8 }}>
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={
              language === 'th'
                ? `พิมพ์ข้อความใน${tabLabels[channel]}...`
                : language === 'zh'
                ? `在${tabLabels[channel]}输入消息...`
                : `Type a message in ${tabLabels[channel]}...`
            }
            style={{ flex: 1 }}
            maxLength={220}
          />
          <button className="btn btn-gold btn-sm" type="submit" style={{ padding: '0 18px' }}>
            <Send size={16} />
          </button>
        </form>
      </div>
    </div>
  );
};
