import React, { useState } from 'react';
import type { UserProfile } from '@iris-bomber/shared';
import { LogIn, ShieldCheck, User, UserPlus, X } from 'lucide-react';
import { soundManager } from '../audio/SoundManager';
import { useLanguage } from '../i18n/LanguageContext';
import { loginAccount, registerAccount } from '../services/api';
import { LanguageSwitcher } from './LanguageSwitcher';

interface AuthModalProps {
  onClose: () => void;
  onSuccess: (profile: UserProfile, token: string) => void;
  onContinueGuest: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  onClose,
  onSuccess,
  onContinueGuest,
}) => {
  const { t } = useLanguage();
  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res =
        tab === 'login'
          ? await loginAccount(username, password)
          : await registerAccount(username, password);
      soundManager.playPowerUp();
      onSuccess(res.profile, res.token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="overlay-modal" style={{ position: 'fixed' }}>
      <div className="panel" style={{ padding: 28, maxWidth: 440, width: '100%', position: 'relative' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <LanguageSwitcher />
          <button
            className="btn btn-ghost btn-sm"
            onClick={onClose}
            style={{ padding: 8 }}
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        <h2 style={{ fontSize: '1.7rem', color: '#fde047', marginBottom: 6 }}>
          {tab === 'login' ? t.accountLogin : t.createAccount}
        </h2>
        <p style={{ color: '#94a3b8', fontSize: '0.9rem', marginBottom: 18 }}>
          {t.authSubtitle}
        </p>

        <div style={{ display: 'flex', gap: 8, marginBottom: 18 }}>
          <button
            className={`btn btn-sm ${tab === 'login' ? 'btn-primary' : 'btn-ghost'}`}
            style={{ flex: 1 }}
            onClick={() => {
              soundManager.playMenuClick();
              setTab('login');
              setError(null);
            }}
          >
            <LogIn size={15} /> {t.login}
          </button>
          <button
            className={`btn btn-sm ${tab === 'register' ? 'btn-primary' : 'btn-ghost'}`}
            style={{ flex: 1 }}
            onClick={() => {
              soundManager.playMenuClick();
              setTab('register');
              setError(null);
            }}
          >
            <UserPlus size={15} /> {t.registerTab}
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: '0.85rem', color: '#cbd5e1' }}>
            {t.usernameLabel}
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder={t.usernamePlaceholder}
              required
              autoFocus
            />
          </label>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: '0.85rem', color: '#cbd5e1' }}>
            {t.passwordLabel}
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t.passwordPlaceholder}
              required
            />
          </label>

          {error && (
            <div style={{ padding: '10px 12px', borderRadius: 10, background: 'rgba(239,68,68,0.2)', color: '#fca5a5', fontSize: '0.86rem', fontWeight: 700 }}>
              {error}
            </div>
          )}

          <button className="btn btn-gold" type="submit" disabled={loading} style={{ marginTop: 4 }}>
            <ShieldCheck size={18} />
            {loading ? t.pleaseWait : tab === 'login' ? t.signInBtn : t.createAccount}
          </button>
        </form>

        <div style={{ marginTop: 16, paddingTop: 14, borderTop: '1px solid rgba(148,163,184,0.2)', textAlign: 'center' }}>
          <button
            className="btn btn-ghost btn-sm"
            style={{ width: '100%' }}
            onClick={() => {
              soundManager.playMenuClick();
              onContinueGuest();
            }}
          >
            <User size={15} /> {t.continueGuestBtn}
          </button>
        </div>
      </div>
    </div>
  );
};
