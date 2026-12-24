import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  containsProfanity,
  type AdminSupportMessage,
  type ChatMessage,
  type PrivateChatMessage,
  type UserProfile,
} from '@iris-bomber/shared';
import { Globe, MessageSquare, Send, Shield, UserCheck, X } from 'lucide-react';
import { soundManager } from '../audio/SoundManager';
import { useLanguage } from '../i18n/LanguageContext';
import { getSavedToken } from '../services/api';
import { multiplayerService } from '../services/multiplayer';
import type { InspectablePlayerProfile } from './PlayerProfileModal';

type ChatTab = 'world' | 'private' | 'admin';

interface ChatModalProps {
  profile: UserProfile;
  onInspectPlayer?: (player: InspectablePlayerProfile) => void;
  onClose: () => void;
}

export const ChatModal: React.FC<ChatModalProps> = ({ profile, onInspectPlayer, onClose }) => {
  const { language } = useLanguage();
  const isAdmin = profile.role === 'admin';
  const [tab, setTab] = useState<ChatTab>('world');
  const [text, setText] = useState('');
  const [targetUsername, setTargetUsername] = useState('');
  const [selectedTicketUserId, setSelectedTicketUserId] = useState<string>('');
  const [chatWarning, setChatWarning] = useState<string | null>(null);

  const [worldMessages, setWorldMessages] = useState<ChatMessage[]>([]);
  const [privateMessages, setPrivateMessages] = useState<PrivateChatMessage[]>([]);
  const [adminMessages, setAdminMessages] = useState<AdminSupportMessage[]>([]);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const sock = multiplayerService.connect();

    const offHist = multiplayerService.onChatHistory((hist) => {
      setWorldMessages(hist.world ?? []);
    });
    const offMsg = multiplayerService.onChatMessage((msg) => {
      if (msg.channel === 'world') {
        setWorldMessages((prev) => [...prev, msg].slice(-80));
      }
    });

    const onPrivateHist = (list: PrivateChatMessage[]) => setPrivateMessages(list ?? []);
    const onPrivateMsg = (msg: PrivateChatMessage) =>
      setPrivateMessages((prev) => [...prev, msg].slice(-100));
    const onAdminHist = (list: AdminSupportMessage[]) => setAdminMessages(list ?? []);
    const onAdminMsg = (msg: AdminSupportMessage) =>
      setAdminMessages((prev) => [...prev, msg].slice(-100));
    const onChatError = (err: string) => setChatWarning(err);

    sock.on('chat:private:history', onPrivateHist);
    sock.on('chat:private:message', onPrivateMsg);
    sock.on('chat:admin:history', onAdminHist);
    sock.on('chat:admin:message', onAdminMsg);
    sock.on('chat:error', onChatError);

    sock.emit('chat:register', {
      userId: profile.id,
      username: profile.username,
      token: getSavedToken(),
    });
    multiplayerService.requestChatHistory();

    return () => {
      offHist();
      offMsg();
      sock.off('chat:private:history', onPrivateHist);
      sock.off('chat:private:message', onPrivateMsg);
      sock.off('chat:admin:history', onAdminHist);
      sock.off('chat:admin:message', onAdminMsg);
      sock.off('chat:error', onChatError);
    };
  }, [profile.id, profile.username]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [worldMessages, privateMessages, adminMessages, tab, selectedTicketUserId]);

  const adminTickets = useMemo(() => {
    const map = new Map<string, { userId: string; username: string }>();
    for (const m of adminMessages) {
      if (!map.has(m.ticketUserId)) {
        map.set(m.ticketUserId, { userId: m.ticketUserId, username: m.ticketUsername });
      }
    }
    return Array.from(map.values());
  }, [adminMessages]);

  useEffect(() => {
    if (isAdmin && !selectedTicketUserId && adminTickets.length > 0) {
      setSelectedTicketUserId(adminTickets[0].userId);
    }
  }, [isAdmin, selectedTicketUserId, adminTickets]);

  const filteredPrivateMessages = useMemo(() => {
    const filterName = targetUsername.trim().toLowerCase();
    if (!filterName) return privateMessages;
    return privateMessages.filter(
      (m) =>
        m.senderName.toLowerCase() === filterName ||
        m.recipientName.toLowerCase() === filterName
    );
  }, [privateMessages, targetUsername]);

  const visibleAdminMessages = useMemo(() => {
    if (!isAdmin) return adminMessages;
    if (!selectedTicketUserId) return adminMessages;
    return adminMessages.filter((m) => m.ticketUserId === selectedTicketUserId);
  }, [adminMessages, isAdmin, selectedTicketUserId]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = text.trim();
    if (!clean) return;
    if (containsProfanity(clean)) {
      setChatWarning(
        language === 'th'
          ? '⚠ ห้ามใช้คำหยาบคาย ด่าบุพการี หรือคำลามกอนาจารในช่องแชต!'
          : language === 'zh'
            ? '⚠ 聊天中禁止使用粗俗或侮辱性语言！'
            : '⚠ Profanity or offensive language is not allowed in chat!'
      );
      return;
    }

    setChatWarning(null);
    soundManager.playMenuClick();
    const sock = multiplayerService.connect();

    if (tab === 'world') {
      multiplayerService.sendChatMessage({
        channel: 'world',
        senderId: profile.id,
        senderName: profile.username,
        senderCharacterId: profile.selectedCharacterId,
        text: clean,
      });
    } else if (tab === 'private') {
      const target = targetUsername.trim();
      if (!target) {
        setChatWarning('กรุณากรอกชื่อผู้เล่น/เพื่อนที่ต้องการทักหา');
        return;
      }
      sock.emit('chat:private:send', {
        senderId: profile.id,
        senderName: profile.username,
        senderCharacterId: profile.selectedCharacterId,
        recipientUsername: target,
        text: clean,
      });
    } else if (tab === 'admin') {
      const ticket = adminTickets.find((t) => t.userId === selectedTicketUserId);
      sock.emit('chat:admin:send', {
        senderId: profile.id,
        senderName: profile.username,
        senderCharacterId: profile.selectedCharacterId,
        ticketUserId: isAdmin ? selectedTicketUserId : profile.id,
        ticketUsername: isAdmin ? ticket?.username : profile.username,
        text: clean,
      });
    }
    setText('');
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(6, 8, 22, 0.8)',
        backdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1200,
        padding: 16,
      }}
    >
      <div
        className="card"
        style={{
          width: '100%',
          maxWidth: 660,
          height: '82vh',
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
          padding: 20,
          borderColor: 'rgba(56, 189, 248, 0.35)',
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <MessageSquare size={22} color="#38bdf8" />
            <h2 className="font-display" style={{ margin: 0, fontSize: '1.1rem' }}>
              {language === 'th' ? 'ระบบแชต IRIS BOMBER' : 'IRIS BOMBER CHAT'}
            </h2>
          </div>
          <button className="btn btn-ghost btn-sm" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        {/* 3 Separated Tabs */}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            className={`btn btn-sm ${tab === 'world' ? 'btn-cyan' : 'btn-ghost'}`}
            onClick={() => {
              soundManager.playMenuClick();
              setTab('world');
              setChatWarning(null);
            }}
          >
            <Globe size={15} /> แชตโลก (ทุกคน)
          </button>
          <button
            className={`btn btn-sm ${tab === 'private' ? 'btn-green' : 'btn-ghost'}`}
            onClick={() => {
              soundManager.playMenuClick();
              setTab('private');
              setChatWarning(null);
            }}
          >
            <UserCheck size={15} /> แชตส่วนตัว (เพื่อน)
          </button>
          <button
            className={`btn btn-sm ${tab === 'admin' ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => {
              soundManager.playMenuClick();
              setTab('admin');
              setChatWarning(null);
            }}
          >
            <Shield size={15} /> {isAdmin ? 'แชตแอดมิน (คำร้องทั้งหมด)' : 'แชตกับแอดมิน (ส่งเรื่อง)'}
          </button>
        </div>

        {/* Private Chat Target Input */}
        {tab === 'private' && (
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <span className="text-muted" style={{ fontSize: '0.8rem', whiteSpace: 'nowrap' }}>
              ทักหาผู้เล่น:
            </span>
            <input
              type="text"
              value={targetUsername}
              onChange={(e) => setTargetUsername(e.target.value)}
              placeholder="พิมพ์ชื่อเพื่อน/ผู้เล่น (เช่น Lyra_Pro)..."
              style={{
                flex: 1,
                padding: '6px 10px',
                borderRadius: 6,
                background: 'rgba(255,255,255,0.06)',
                border: '1px solid rgba(255,255,255,0.16)',
                color: '#fff',
                fontSize: '0.85rem',
              }}
            />
          </div>
        )}

        {/* Admin Ticket Selector (Admin Only) */}
        {tab === 'admin' && isAdmin && (
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <span className="text-muted" style={{ fontSize: '0.8rem' }}>
              เลือกผู้เล่นที่ส่งเรื่อง:
            </span>
            {adminTickets.length === 0 ? (
              <span className="text-muted" style={{ fontSize: '0.8rem' }}>
                ยังไม่มีคำร้องขอ
              </span>
            ) : (
              adminTickets.map((t) => (
                <button
                  key={t.userId}
                  type="button"
                  className={`btn btn-sm ${selectedTicketUserId === t.userId ? 'btn-primary' : 'btn-ghost'}`}
                  onClick={() => setSelectedTicketUserId(t.userId)}
                >
                  {t.username}
                </button>
              ))
            )}
          </div>
        )}

        {/* Message List */}
        <div
          style={{
            flex: 1,
            overflowY: 'auto',
            background: 'rgba(10, 12, 28, 0.72)',
            border: '1px solid var(--border-glass)',
            borderRadius: 10,
            padding: 12,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          {tab === 'world' &&
            worldMessages.map((m) => (
              <div key={m.id} style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.8rem' }}>
                  <button
                    type="button"
                    onClick={() =>
                      onInspectPlayer?.({
                        id: m.senderId,
                        username: m.senderName,
                        characterId: m.senderCharacterId,
                        rankPoints: 1000,
                        wins: 0,
                        matchesPlayed: 0,
                        kills: 0,
                        winRate: 0,
                        isProfilePublic: true,
                      })
                    }
                    style={{
                      background: 'none',
                      border: 'none',
                      padding: 0,
                      fontWeight: 700,
                      cursor: 'pointer',
                      color: m.senderId === profile.id ? '#38bdf8' : '#e2e8f0',
                    }}
                  >
                    {m.senderName}
                  </button>
                  <span className="text-muted" style={{ fontSize: '0.7rem' }}>
                    {new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                <div style={{ fontSize: '0.9rem', color: '#f1f5f9', wordBreak: 'break-word' }}>{m.text}</div>
              </div>
            ))}

          {tab === 'private' &&
            (filteredPrivateMessages.length === 0 ? (
              <div className="text-muted" style={{ textAlign: 'center', marginTop: 24, fontSize: '0.85rem' }}>
                ยังไม่มีข้อความส่วนตัว — พิมพ์ชื่อเพื่อนด้านบนแล้วส่งข้อความทักทายได้เลยครับ
              </div>
            ) : (
              filteredPrivateMessages.map((m) => (
                <div key={m.id} style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.8rem' }}>
                    <span style={{ fontWeight: 700, color: m.senderId === profile.id ? '#4ade80' : '#facc15' }}>
                      {m.senderName} → {m.recipientName}
                    </span>
                    <span className="text-muted" style={{ fontSize: '0.7rem' }}>
                      {new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.9rem', color: '#f1f5f9', wordBreak: 'break-word' }}>{m.text}</div>
                </div>
              ))
            ))}

          {tab === 'admin' &&
            (visibleAdminMessages.length === 0 ? (
              <div className="text-muted" style={{ textAlign: 'center', marginTop: 24, fontSize: '0.85rem' }}>
                {isAdmin
                  ? 'ยังไม่มีคำร้องขอจากผู้เล่น'
                  : 'ส่งเรื่อง คำร้องขอ หรือสอบถามแอดมินได้ที่นี่ (เฉพาะคุณและแอดมินเท่านั้นที่มองเห็น)'}
              </div>
            ) : (
              visibleAdminMessages.map((m) => (
                <div key={m.id} style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.8rem' }}>
                    <span
                      style={{
                        fontWeight: 700,
                        color: m.senderRole === 'admin' ? '#f472b6' : '#38bdf8',
                      }}
                    >
                      {m.senderRole === 'admin' ? `[ADMIN] ${m.senderName}` : m.senderName}
                    </span>
                    <span className="text-muted" style={{ fontSize: '0.7rem' }}>
                      {new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.9rem', color: '#f1f5f9', wordBreak: 'break-word' }}>{m.text}</div>
                </div>
              ))
            ))}
          <div ref={endRef} />
        </div>

        {chatWarning && (
          <div
            style={{
              padding: '8px 12px',
              borderRadius: 8,
              background: 'rgba(239, 68, 68, 0.16)',
              border: '1px solid rgba(239, 68, 68, 0.4)',
              color: '#fca5a5',
              fontSize: '0.82rem',
            }}
          >
            {chatWarning}
          </div>
        )}

        {/* Input */}
        <form onSubmit={handleSend} style={{ display: 'flex', gap: 8 }}>
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={
              tab === 'world'
                ? 'พิมพ์ข้อความถึงทุกคนในแชตโลก...'
                : tab === 'private'
                  ? 'พิมพ์ข้อความส่วนตัวถึงเพื่อน...'
                  : 'พิมพ์คำร้องขอหรือสอบถามแอดมิน...'
            }
            maxLength={220}
            style={{
              flex: 1,
              padding: '10px 12px',
              borderRadius: 8,
              background: 'rgba(255,255,255,0.06)',
              border: '1px solid var(--border-glass)',
              color: '#fff',
            }}
          />
          <button type="submit" className="btn btn-cyan">
            <Send size={16} /> ส่ง
          </button>
        </form>
      </div>
    </div>
  );
};
