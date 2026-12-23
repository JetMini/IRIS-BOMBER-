import React, { useCallback, useEffect, useState } from 'react';
import {
  Ban,
  Check,
  Coins,
  KeyRound,
  Plus,
  RefreshCw,
  Shield,
  ShieldAlert,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { soundManager } from '../audio/SoundManager';

interface AdminUserRow {
  id: string;
  username: string;
  role: 'player' | 'admin';
  isBanned: boolean;
  goldCoins: number;
  wins: number;
  matchesPlayed: number;
  rankPoints: number;
  createdAt: string;
}

interface RewardKeyRow {
  code: string;
  rewardCoins: number;
  maxUses: number;
  usedCount: number;
  createdBy: string;
  createdAt: string;
}

interface AdminModalProps {
  authToken: string;
  onOpenAvatarStudio: () => void;
  onWalletUpdated: () => void;
  onClose: () => void;
}

export const AdminModal: React.FC<AdminModalProps> = ({
  authToken,
  onOpenAvatarStudio,
  onWalletUpdated,
  onClose,
}) => {
  const [tab, setTab] = useState<'users' | 'keys'>('users');
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [keys, setKeys] = useState<RewardKeyRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [topUpAmount, setTopUpAmount] = useState<number>(500);

  // Key generator form
  const [newKeyCode, setNewKeyCode] = useState('');
  const [newKeyCoins, setNewKeyCoins] = useState<number>(200);
  const [newKeyMaxUses, setNewKeyMaxUses] = useState<number>(10);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [uRes, kRes] = await Promise.all([
        fetch('/api/admin/users', { headers: { Authorization: `Bearer ${authToken}` } }),
        fetch('/api/admin/keys', { headers: { Authorization: `Bearer ${authToken}` } }),
      ]);
      if (uRes.ok) {
        const uData = (await uRes.json()) as { users: AdminUserRow[] };
        setUsers(uData.users ?? []);
      }
      if (kRes.ok) {
        const kData = (await kRes.json()) as { keys: RewardKeyRow[] };
        setKeys(kData.keys ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [authToken]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const showStatus = (msg: string) => {
    setStatusMsg(msg);
    window.setTimeout(() => setStatusMsg((c) => (c === msg ? null : c)), 2800);
  };

  const handleToggleRole = async (u: AdminUserRow) => {
    const nextRole = u.role === 'admin' ? 'player' : 'admin';
    const res = await fetch(`/api/admin/users/${u.id}/role`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ role: nextRole }),
    });
    if (res.ok) {
      soundManager.playPowerUp();
      showStatus(`เปลี่ยนยศของ ${u.username} เป็น ${nextRole.toUpperCase()} แล้ว`);
      loadData();
    } else {
      const err = (await res.json().catch(() => ({}))) as { error?: string };
      showStatus(err.error || 'ไม่สามารถเปลี่ยนยศได้');
    }
  };

  const handleToggleBan = async (u: AdminUserRow) => {
    const nextBan = !u.isBanned;
    const res = await fetch(`/api/admin/users/${u.id}/ban`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ isBanned: nextBan }),
    });
    if (res.ok) {
      soundManager.playMenuClick();
      showStatus(nextBan ? `แบนผู้เล่น ${u.username} เรียบร้อย` : `ปลดแบน ${u.username} แล้ว`);
      loadData();
    } else {
      const err = (await res.json().catch(() => ({}))) as { error?: string };
      showStatus(err.error || 'ไม่สามารถดำเนินการแบนได้');
    }
  };

  const handleTopUpCoins = async (u: AdminUserRow) => {
    const res = await fetch(`/api/admin/users/${u.id}/coins`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ amount: topUpAmount }),
    });
    if (res.ok) {
      soundManager.playVictory();
      showStatus(`เติม +${topUpAmount} เหรียญทองให้ ${u.username} เรียบร้อย!`);
      onWalletUpdated();
      loadData();
    }
  };

  const handleCreateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/keys', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        code: newKeyCode,
        rewardCoins: newKeyCoins,
        maxUses: newKeyMaxUses,
      }),
    });
    if (res.ok) {
      const data = (await res.json()) as { key: RewardKeyRow };
      soundManager.playVictory();
      setNewKeyCode('');
      showStatus(`สร้างคีย์รางวัล "${data.key.code}" (+${data.key.rewardCoins} ทอง) สำเร็จ!`);
      loadData();
    } else {
      const err = (await res.json().catch(() => ({}))) as { error?: string };
      showStatus(err.error || 'ไม่สามารถสร้างคีย์ได้');
    }
  };

  return (
    <div className="overlay-modal" style={{ position: 'fixed', zIndex: 110 }} onClick={onClose}>
      <div
        className="panel"
        style={{
          padding: 22,
          maxWidth: 820,
          width: '100%',
          maxHeight: '88vh',
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
          border: '2px solid rgba(250, 204, 21, 0.7)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <ShieldAlert size={22} color="#facc15" />
            <h3 style={{ fontSize: '1.35rem', color: '#fde047', margin: 0 }}>
              ระบบจัดการแอดมิน (Admin Control Panel)
            </h3>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              className="btn btn-gold btn-sm"
              onClick={() => {
                soundManager.playMenuClick();
                onClose();
                onOpenAvatarStudio();
              }}
            >
              <Sparkles size={15} /> เปิด Avatar Studio (Admin)
            </button>
            <button className="btn btn-ghost btn-sm" onClick={loadData} disabled={loading}>
              <RefreshCw size={15} /> รีเฟรช
            </button>
            <button className="btn btn-ghost btn-sm" style={{ padding: 6 }} onClick={onClose}>
              <X size={16} />
            </button>
          </div>
        </div>

        {statusMsg && (
          <div
            style={{
              padding: '8px 14px',
              borderRadius: 10,
              background: 'rgba(22, 101, 52, 0.65)',
              border: '1px solid #4ade80',
              color: '#fef08a',
              fontWeight: 800,
              fontSize: '0.86rem',
            }}
          >
            {statusMsg}
          </div>
        )}

        <div style={{ display: 'flex', gap: 10 }}>
          <button
            className={`btn btn-sm ${tab === 'users' ? 'btn-cyan' : 'btn-ghost'}`}
            onClick={() => { soundManager.playMenuClick(); setTab('users'); }}
          >
            <Users size={15} /> รายชื่อผู้เล่น / ยศ / เติมเหรียญ / แบน ({users.length})
          </button>
          <button
            className={`btn btn-sm ${tab === 'keys' ? 'btn-gold' : 'btn-ghost'}`}
            onClick={() => { soundManager.playMenuClick(); setTab('keys'); }}
          >
            <KeyRound size={15} /> สร้างคีย์แจกของรางวัล ({keys.length})
          </button>
        </div>

        {tab === 'users' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, overflowY: 'auto', paddingRight: 4 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '0.85rem', color: '#cbd5e1' }}>
              <span>จำนวนเหรียญที่จะกดเติมให้ผู้เล่น:</span>
              {[100, 500, 1000, 5000].map((amt) => (
                <button
                  key={amt}
                  type="button"
                  className={`btn btn-sm ${topUpAmount === amt ? 'btn-gold' : 'btn-ghost'}`}
                  style={{ padding: '4px 10px' }}
                  onClick={() => setTopUpAmount(amt)}
                >
                  +{amt}
                </button>
              ))}
            </div>

            {users.map((u) => (
              <div
                key={u.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 10,
                  padding: '10px 14px',
                  borderRadius: 12,
                  background: u.isBanned ? 'rgba(127, 29, 29, 0.35)' : 'rgba(15, 23, 42, 0.72)',
                  border: u.role === 'admin' ? '1px solid #facc15' : '1px solid rgba(148, 163, 184, 0.2)',
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <strong style={{ color: '#fff', fontSize: '0.96rem' }}>{u.username}</strong>
                    {u.role === 'admin' && (
                      <span className="badge badge-gold" style={{ fontSize: '0.7rem' }}>
                        <Shield size={11} /> ADMIN
                      </span>
                    )}
                    {u.isBanned && (
                      <span className="badge badge-red" style={{ fontSize: '0.7rem' }}>
                        BANNED
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: '0.76rem', color: '#94a3b8', marginTop: 2 }}>
                    🪙 {u.goldCoins.toLocaleString()} ทอง • ชนะ {u.wins}/{u.matchesPlayed} • {u.rankPoints} RP
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <button
                    className="btn btn-gold btn-sm"
                    style={{ padding: '5px 10px', fontSize: '0.76rem' }}
                    onClick={() => handleTopUpCoins(u)}
                  >
                    <Coins size={13} /> เติม +{topUpAmount}
                  </button>
                  <button
                    className={`btn btn-sm ${u.role === 'admin' ? 'btn-ghost' : 'btn-cyan'}`}
                    style={{ padding: '5px 10px', fontSize: '0.76rem' }}
                    onClick={() => handleToggleRole(u)}
                  >
                    <Shield size={13} /> {u.role === 'admin' ? 'ถอดยศแอดมิน' : 'ใส่ยศแอดมิน'}
                  </button>
                  <button
                    className={`btn btn-sm ${u.isBanned ? 'btn-green' : 'btn-danger'}`}
                    style={{ padding: '5px 10px', fontSize: '0.76rem' }}
                    onClick={() => handleToggleBan(u)}
                  >
                    <Ban size={13} /> {u.isBanned ? 'ปลดแบน' : 'แบนผู้เล่น'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, overflowY: 'auto' }}>
            <form
              onSubmit={handleCreateKey}
              style={{
                display: 'flex',
                gap: 8,
                flexWrap: 'wrap',
                alignItems: 'center',
                padding: 12,
                borderRadius: 12,
                background: 'rgba(15, 23, 42, 0.72)',
              }}
            >
              <input
                className="input"
                placeholder="รหัสคีย์ (เว้นว่างเพื่อสุ่ม)"
                value={newKeyCode}
                onChange={(e) => setNewKeyCode(e.target.value)}
                style={{ flex: 1, minWidth: 160 }}
              />
              <input
                className="input"
                type="number"
                min={10}
                max={100000}
                value={newKeyCoins}
                onChange={(e) => setNewKeyCoins(Number(e.target.value))}
                style={{ width: 110 }}
                title="จำนวนเหรียญทอง"
              />
              <input
                className="input"
                type="number"
                min={1}
                max={1000}
                value={newKeyMaxUses}
                onChange={(e) => setNewKeyMaxUses(Number(e.target.value))}
                style={{ width: 90 }}
                title="จำนวนครั้งที่ใช้ได้"
              />
              <button type="submit" className="btn btn-green btn-sm">
                <Plus size={15} /> สร้างคีย์แจกเหรียญ
              </button>
            </form>

            {keys.map((k) => (
              <div
                key={k.code}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '10px 14px',
                  borderRadius: 12,
                  background: 'rgba(15, 23, 42, 0.65)',
                  border: '1px solid rgba(148, 163, 184, 0.2)',
                }}
              >
                <div>
                  <strong style={{ color: '#fde047', fontSize: '0.98rem', letterSpacing: '0.06em' }}>
                    {k.code}
                  </strong>
                  <div style={{ fontSize: '0.76rem', color: '#94a3b8' }}>
                    รางวัล: +{k.rewardCoins.toLocaleString()} เหรียญทอง • ใช้แล้ว {k.usedCount}/{k.maxUses} ครั้ง
                  </div>
                </div>
                <span className={`badge ${k.usedCount >= k.maxUses ? 'badge-red' : 'badge-green'}`}>
                  <Check size={12} /> {k.usedCount >= k.maxUses ? 'หมดแล้ว' : 'ใช้งานได้'}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
