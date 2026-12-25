import React, { useState } from 'react';
import { X, Lock, Mail, User as UserIcon } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

export function AuthModal() {
  const { authModalOpen, setAuthModalOpen, login, register } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!authModalOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await register(name, email, password);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'حدث خطأ غير متوقع');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={() => setAuthModalOpen(false)} role="dialog" aria-modal="true">
      <div className="modal-card" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
          <h2 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: '1.6rem' }}>
            {mode === 'login' ? 'تسجيل الدخول إلى نور القرآن' : 'إنشاء حساب جديد'}
          </h2>
          <button
            type="button"
            className="icon-btn-surface"
            onClick={() => setAuthModalOpen(false)}
            aria-label="إغلاق"
          >
            <X size={18} />
          </button>
        </div>

        <div className="tabs-bar">
          <button
            type="button"
            className={`tab-pill ${mode === 'login' ? 'active' : ''}`}
            onClick={() => {
              setMode('login');
              setError('');
            }}
          >
            تسجيل الدخول
          </button>
          <button
            type="button"
            className={`tab-pill ${mode === 'register' ? 'active' : ''}`}
            onClick={() => {
              setMode('register');
              setError('');
            }}
          >
            حساب جديد
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {mode === 'register' && (
            <div>
              <label style={{ display: 'block', fontSize: '0.88rem', fontWeight: 700, marginBottom: 5 }}>
                الاسم الكامل
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type="text"
                  className="input"
                  placeholder="أدخل اسمك"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
            </div>
          )}

          <div>
            <label style={{ display: 'block', fontSize: '0.88rem', fontWeight: 700, marginBottom: 5 }}>
              <Mail size={14} style={{ verticalAlign: 'middle', marginInlineEnd: 5 }} />
              البريد الإلكتروني
            </label>
            <input
              type="email"
              className="input"
              placeholder="name@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              dir="ltr"
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.88rem', fontWeight: 700, marginBottom: 5 }}>
              <Lock size={14} style={{ verticalAlign: 'middle', marginInlineEnd: 5 }} />
              كلمة المرور
            </label>
            <input
              type="password"
              className="input"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              dir="ltr"
            />
          </div>

          {error && (
            <div
              style={{
                padding: '10px 12px',
                borderRadius: 10,
                background: 'rgba(185, 28, 28, 0.1)',
                color: '#b91c1c',
                fontSize: '0.88rem',
                fontWeight: 700,
              }}
            >
              {error}
            </div>
          )}

          <button type="submit" className="btn btn-primary" disabled={submitting}>
            <UserIcon size={16} />
            <span>{submitting ? 'جارٍ المعالجة...' : mode === 'login' ? 'دخول' : 'إنشاء الحساب'}</span>
          </button>
        </form>

        <div
          style={{
            marginTop: 18,
            padding: 12,
            borderRadius: 10,
            background: 'var(--bg-surface-alt)',
            fontSize: '0.82rem',
            color: 'var(--text-secondary)',
          }}
        >
          حسابك يحفظ المفضلة والملاحظات الشخصية وقوائم السور وآخر موضع للقراءة في قاعدة البيانات عبر جميع أجهزتك.
        </div>
      </div>
    </div>
  );
}
