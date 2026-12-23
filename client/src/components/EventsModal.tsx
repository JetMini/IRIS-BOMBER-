import React, { useEffect, useState } from 'react';
import { Gift, Sparkles, X } from 'lucide-react';
import { soundManager } from '../audio/SoundManager';
import { claimEventReward, fetchEventStatus } from '../services/api';

interface EventsModalProps {
  authToken: string | null;
  onClose: () => void;
  onRequireLogin: () => void;
  onCoinsUpdated: (newCoins: number) => void;
}

export const EventsModal: React.FC<EventsModalProps> = ({
  authToken,
  onClose,
  onRequireLogin,
  onCoinsUpdated,
}) => {
  const [claimedEvents, setClaimedEvents] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);

  useEffect(() => {
    if (!authToken) return;
    fetchEventStatus(authToken)
      .then((list) => setClaimedEvents(list))
      .catch(() => {});
  }, [authToken]);

  const isClaimed = claimedEvents.includes('new_player_1000');

  const handleClaim = async () => {
    if (!authToken) {
      onClose();
      onRequireLogin();
      return;
    }
    setLoading(true);
    setMessage(null);
    try {
      const res = await claimEventReward(authToken, 'new_player_1000');
      setClaimedEvents(res.claimedEvents);
      onCoinsUpdated(res.goldCoins);
      soundManager.playPowerUp();
      setMessage({ text: 'รับเหรียญทอง 1,000 เหรียญสำเร็จ! นำไปซื้อตัวละครได้เลย', ok: true });
    } catch (err) {
      setMessage({
        text: err instanceof Error ? err.message : 'ไม่สามารถรับรางวัลได้',
        ok: false,
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="overlay-modal" style={{ position: 'fixed', zIndex: 9999 }}>
      <div className="panel" style={{ padding: 26, maxWidth: 480, width: '92%', position: 'relative' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <h2 style={{ fontSize: '1.5rem', color: '#fde047', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Sparkles size={22} /> กิจกรรมพิเศษ (Events)
          </h2>
          <button className="btn btn-ghost btn-sm" onClick={onClose} style={{ padding: 8 }} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div
          style={{
            padding: 18,
            borderRadius: 14,
            background: 'linear-gradient(135deg, rgba(250,204,21,0.14), rgba(59,130,246,0.14))',
            border: '1px solid rgba(250,204,21,0.35)',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '1.15rem', fontWeight: 800, color: '#fef08a', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Gift size={18} color="#facc15" /> ผู้เล่นใหม่
            </span>
            <span
              style={{
                fontSize: '0.75rem',
                fontWeight: 700,
                padding: '3px 10px',
                borderRadius: 999,
                background: 'rgba(234,179,8,0.25)',
                color: '#fde047',
              }}
            >
              ช่วงโปรโมชั่น
            </span>
          </div>

          <p style={{ color: '#e2e8f0', fontSize: '0.92rem', margin: 0 }}>
            รับเหรียญทอง <strong style={{ color: '#facc15' }}>1,000 เหรียญ</strong> ฟรีสำหรับทุกไอดี เพื่อนำไปซื้อตัวละครเริ่มต้น!
          </p>

          {message && (
            <div
              style={{
                padding: '8px 12px',
                borderRadius: 8,
                fontSize: '0.85rem',
                fontWeight: 700,
                background: message.ok ? 'rgba(34,197,94,0.2)' : 'rgba(239,68,68,0.2)',
                color: message.ok ? '#86efac' : '#fca5a5',
              }}
            >
              {message.text}
            </div>
          )}

          <button
            className="btn btn-gold"
            disabled={loading || isClaimed}
            onClick={handleClaim}
            style={{ marginTop: 4 }}
          >
            {isClaimed ? 'รับเหรียญทอง 1,000 แล้ว ✓' : loading ? 'กำลังดำเนินการ...' : 'รับเหรียญทอง 1,000'}
          </button>
        </div>
      </div>
    </div>
  );
};
