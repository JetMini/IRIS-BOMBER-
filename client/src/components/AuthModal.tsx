import React, { useState } from 'react';
import type { UserProfile } from '@iris-bomber/shared';
import { LogIn, Mail, ShieldCheck, User, UserPlus, X } from 'lucide-react';
import { soundManager } from '../audio/SoundManager';
import { useLanguage } from '../i18n/LanguageContext';
import { changeAccountEmail, loginAccount, registerAccount, sendGmailOtp, verifyGmailOtp } from '../services/api';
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
  const [tab, setTab] = useState<'login' | 'register' | 'gmail' | 'change_email'>('login');
  const [gmailMode, setGmailMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [gmail, setGmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpHint, setOtpHint] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSendOtp = async (purpose: 'login' | 'register' | 'change_email') => {
    setError(null);
    setOtpHint(null);
    setLoading(true);
    try {
      const res = await sendGmailOtp(gmail, purpose);
      setOtpSent(true);
      if (res.devCode) {
        setOtpHint(`รหัสยืนยัน 6 หลักของคุณ: ${res.devCode}`);
      } else {
        setOtpHint(res.message);
      }
      soundManager.playMenuClick();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ส่งรหัสยืนยันไม่สำเร็จ');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (tab === 'gmail') {
        const res = await verifyGmailOtp({
          email: gmail,
          code: otpCode,
          purpose: gmailMode,
          username: gmailMode === 'register' ? username : undefined,
          password: gmailMode === 'register' ? password : undefined,
        });
        soundManager.playPowerUp();
        onSuccess(res.profile, res.token);
        return;
      }
      if (tab === 'change_email') {
        const res = await changeAccountEmail({
          username,
          password,
          newEmail: gmail,
          code: otpCode,
        });
        soundManager.playPowerUp();
        onSuccess(res.profile, res.token);
        return;
      }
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

        <h2 style={{ fontSize: '1.6rem', color: '#fde047', marginBottom: 6 }}>
          {tab === 'login'
            ? t.accountLogin
            : tab === 'register'
              ? t.createAccount
              : tab === 'gmail'
                ? 'เข้าสู่ระบบ / สมัครด้วย Gmail'
                : 'แจ้งเข้าไม่ได้ / ขอเปลี่ยนเมลใหม่'}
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
          <button
            className={`btn btn-sm ${tab === 'gmail' ? 'btn-primary' : 'btn-ghost'}`}
            style={{ flex: 1 }}
            onClick={() => {
              soundManager.playMenuClick();
              setTab('gmail');
              setOtpSent(false);
              setOtpHint(null);
              setError(null);
            }}
          >
            <Mail size={15} /> Gmail
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {tab === 'gmail' && (
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                className={`btn btn-sm ${gmailMode === 'login' ? 'btn-primary' : 'btn-ghost'}`}
                style={{ flex: 1 }}
                onClick={() => {
                  setGmailMode('login');
                  setOtpSent(false);
                  setOtpHint(null);
                  setError(null);
                }}
              >
                เข้าสู่ระบบด้วย Gmail
              </button>
              <button
                type="button"
                className={`btn btn-sm ${gmailMode === 'register' ? 'btn-primary' : 'btn-ghost'}`}
                style={{ flex: 1 }}
                onClick={() => {
                  setGmailMode('register');
                  setOtpSent(false);
                  setOtpHint(null);
                  setError(null);
                }}
              >
                สมัครใหม่ด้วย Gmail
              </button>
            </div>
          )}

          {(tab === 'login' || tab === 'register' || tab === 'change_email' || (tab === 'gmail' && gmailMode === 'register')) && (
            <>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: '0.85rem', color: '#cbd5e1' }}>
                {tab === 'gmail' ? 'ชื่อผู้ใช้ (ไม่บังคับ)' : t.usernameLabel}
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder={t.usernamePlaceholder}
                  required={tab !== 'gmail'}
                  autoFocus={tab !== 'gmail'}
                />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: '0.85rem', color: '#cbd5e1' }}>
                {tab === 'gmail' ? 'รหัสผ่าน (ไม่บังคับ)' : t.passwordLabel}
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t.passwordPlaceholder}
                  required={tab !== 'gmail'}
                />
              </label>
            </>
          )}

          {(tab === 'gmail' || tab === 'change_email') && (
            <>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: '0.85rem', color: '#cbd5e1' }}>
                {tab === 'change_email' ? 'อีเมล Gmail ใหม่ (@gmail.com)' : 'อีเมล Gmail (@gmail.com)'}
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    type="email"
                    value={gmail}
                    onChange={(e) => setGmail(e.target.value)}
                    placeholder="example@gmail.com"
                    required
                    style={{ flex: 1 }}
                  />
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={loading || !gmail.trim()}
                    onClick={() => handleSendOtp(tab === 'change_email' ? 'change_email' : gmailMode)}
                  >
                    ส่งรหัส OTP
                  </button>
                </div>
              </label>

              {otpHint && (
                <div style={{ padding: '8px 12px', borderRadius: 10, background: 'rgba(34,197,94,0.18)', color: '#86efac', fontSize: '0.85rem', fontWeight: 700 }}>
                  {otpHint}
                </div>
              )}

              {(otpSent || otpCode.length > 0) && (
                <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: '0.85rem', color: '#cbd5e1' }}>
                  รหัสยืนยันตัวตน (4-6 หลัก)
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                    placeholder="กรอกรหัส 4-6 หลัก"
                    required
                  />
                </label>
              )}
            </>
          )}

          {error && (
            <div style={{ padding: '10px 12px', borderRadius: 10, background: 'rgba(239,68,68,0.2)', color: '#fca5a5', fontSize: '0.86rem', fontWeight: 700 }}>
              {error}
            </div>
          )}

          <button className="btn btn-gold" type="submit" disabled={loading} style={{ marginTop: 4 }}>
            <ShieldCheck size={18} />
            {loading
              ? t.pleaseWait
              : tab === 'login'
                ? t.signInBtn
                : tab === 'register'
                  ? t.createAccount
                  : tab === 'gmail'
                    ? gmailMode === 'login'
                      ? 'ยืนยันรหัส & เข้าสู่ระบบ'
                      : 'ยืนยันรหัส & สมัครสมาชิก'
                    : 'ยืนยันเปลี่ยนอีเมลใหม่'}
          </button>
        </form>

        <div style={{ marginTop: 12, textAlign: 'center' }}>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            style={{ fontSize: '0.82rem', color: '#93c5fd' }}
            onClick={() => {
              soundManager.playMenuClick();
              setTab(tab === 'change_email' ? 'login' : 'change_email');
              setOtpSent(false);
              setOtpHint(null);
              setError(null);
            }}
          >
            {tab === 'change_email' ? '← กลับไปหน้าเข้าสู่ระบบ' : 'แจ้งเข้าไม่ได้ / ขอเปลี่ยนเมลใหม่'}
          </button>
        </div>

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
