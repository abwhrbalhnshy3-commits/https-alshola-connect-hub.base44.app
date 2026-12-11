import { useCallback, useEffect, useRef, useState } from 'react';
import { Eye, EyeOff, Server, Sparkles } from 'lucide-react';
import CountryPicker from '../components/CountryPicker';
import LogoMark from '../components/LogoMark';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { getServerUrl, isNative, saveServerUrl } from '../lib/config';
import { findCountry } from '../lib/countries';
import { loadGoogleScript } from '../lib/google';

const DEMO = { email: 'qurb@demo.app', password: 'qurb1234' };

const GoogleIcon = () => (
  <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden="true">
    <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.6-.4-3.9z" />
    <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.3 0-9.7-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
    <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.1-4.1 5.6l6.2 5.2C36.9 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z" />
  </svg>
);

export default function Auth() {
  const { login, register, loginWithGoogle } = useAuth();
  const [mode, setMode] = useState('login');
  const [method, setMethod] = useState('phone');
  const [country, setCountry] = useState('YE');
  const [form, setForm] = useState({ name: '', username: '', email: '', phone: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [serverOpen, setServerOpen] = useState(false);
  const [server, setServer] = useState(getServerUrl());
  const [googleClientId, setGoogleClientId] = useState(null);
  const googleBox = useRef(null);

  const update = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  const run = async (task) => {
    setError('');
    setBusy(true);
    try {
      await task();
    } catch (problem) {
      setError(problem.message);
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleCredential = useCallback(
    (response) => {
      if (!response?.credential) return;
      run(() => loginWithGoogle(response.credential));
    },
    [loginWithGoogle]
  );

  useEffect(() => {
    let alive = true;
    api('/api/auth/config')
      .then((data) => alive && setGoogleClientId(data.googleClientId || ''))
      .catch(() => alive && setGoogleClientId(''));
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!googleClientId || !googleBox.current) return undefined;
    let alive = true;
    loadGoogleScript()
      .then(() => {
        if (!alive || !window.google?.accounts?.id) return;
        window.google.accounts.id.initialize({ client_id: googleClientId, callback: handleGoogleCredential });
        googleBox.current.innerHTML = '';
        window.google.accounts.id.renderButton(googleBox.current, {
          type: 'standard',
          theme: 'filled_black',
          size: 'large',
          shape: 'pill',
          text: 'continue_with',
          locale: 'ar',
          width: Math.min(360, Math.max(200, Math.round(googleBox.current.clientWidth || 300))),
        });
      })
      .catch((problem) => alive && setError(problem.message));
    return () => {
      alive = false;
    };
  }, [googleClientId, handleGoogleCredential]);

  const submit = (event) => {
    event.preventDefault();

    if (method === 'phone') {
      const local = form.phone.replace(/\D/g, '').replace(/^0+/, '');
      if (local.length < 6) {
        setError('أدخل رقم هاتف صحيح');
        return;
      }
      const phone = `${findCountry(country).dial}${local}`;
      if (mode === 'login') run(() => login(phone, form.password));
      else run(() => register({ ...form, name: form.name.trim(), username: form.username.trim(), email: '', phone, password: form.password }));
      return;
    }

    if (mode === 'login') run(() => login(form.email.trim(), form.password));
    else run(() => register({ ...form, name: form.name.trim(), username: form.username.trim(), email: form.email.trim(), phone: '' }));
  };

  return (
    <div className="relative flex min-h-[100dvh] flex-col overflow-y-auto px-6 pb-8 pt-12">
      <div className="pointer-events-none absolute -top-24 left-1/2 h-64 w-64 -translate-x-1/2 rounded-full bg-qurb/20 blur-3xl" />

      <div className="relative flex flex-col items-center text-center">
        <LogoMark size={70} />
        <h1 className="mt-4 text-4xl font-extrabold tracking-tight">قُرب</h1>
        <p className="mt-2 text-sm text-slate-400">قريبون من بعضنا، دائماً.</p>
      </div>

      <div className="relative mt-7 grid grid-cols-2 gap-1 rounded-2xl border border-white/5 bg-ink-850 p-1">
        {[
          ['login', 'تسجيل الدخول'],
          ['register', 'حساب جديد'],
        ].map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => {
              setMode(value);
              setError('');
            }}
            className={`rounded-xl py-2.5 text-sm font-bold transition ${
              mode === value ? 'bg-qurb text-ink-950 shadow-glow' : 'text-slate-400'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <form onSubmit={submit} className="relative mt-4 space-y-3">
        {mode === 'register' && (
          <>
            <input className="field" placeholder="الاسم الكامل" value={form.name} onChange={update('name')} autoComplete="name" />
            <input className="field" placeholder="اسم المستخدم (بالإنجليزية)" value={form.username} onChange={update('username')} autoComplete="username" dir="ltr" />
          </>
        )}

        <div className="grid grid-cols-2 gap-1 rounded-xl bg-ink-850/70 p-1">
          {[
            ['phone', 'رقم الهاتف'],
            ['email', 'البريد الإلكتروني'],
          ].map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => {
                setMethod(value);
                setError('');
              }}
              className={`rounded-lg py-2 text-[12.5px] font-bold transition ${
                method === value ? 'bg-ink-800 text-qurb-soft' : 'text-slate-500'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {method === 'phone' ? (
          <div className="flex gap-2">
            <CountryPicker value={country} onChange={setCountry} />
            <input
              className="field flex-1 tabular-nums"
              placeholder="77 123 4567"
              inputMode="tel"
              value={form.phone}
              onChange={update('phone')}
              autoComplete="tel"
              dir="ltr"
            />
          </div>
        ) : (
          <input
            className="field"
            placeholder={mode === 'login' ? 'البريد الإلكتروني أو اسم المستخدم' : 'البريد الإلكتروني'}
            value={form.email}
            onChange={update('email')}
            autoComplete="email"
            dir="ltr"
          />
        )}

        <div className="relative">
          <input
            className="field pl-12"
            placeholder="كلمة المرور"
            type={showPassword ? 'text' : 'password'}
            value={form.password}
            onChange={update('password')}
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            dir="ltr"
          />
          <button
            type="button"
            onClick={() => setShowPassword((current) => !current)}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 transition hover:text-slate-300"
            aria-label="إظهار كلمة المرور"
          >
            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>

        {error && <p className="rounded-xl bg-rose-500/10 px-3 py-2.5 text-[13px] text-rose-300">{error}</p>}

        <button type="submit" className="btn-primary mt-1" disabled={busy}>
          {busy ? 'لحظة...' : mode === 'login' ? 'دخول' : 'إنشاء الحساب'}
        </button>
      </form>

      <div className="relative mt-5 flex items-center gap-3">
        <span className="h-px flex-1 bg-white/10" />
        <span className="text-[11px] font-semibold text-slate-500">أو</span>
        <span className="h-px flex-1 bg-white/10" />
      </div>

      <div className="relative mt-3 flex min-h-[44px] justify-center">
        {googleClientId ? (
          <div ref={googleBox} className="flex w-full justify-center" />
        ) : (
          <button
            type="button"
            onClick={() => setError('تسجيل الدخول بجوجل يحتاج معرّف عميل Google في إعدادات التطبيق')}
            className="flex w-full items-center justify-center gap-2.5 rounded-full border border-white/10 bg-ink-850 py-3 text-sm font-bold text-slate-200 transition active:scale-[0.99]"
          >
            <GoogleIcon />
            المتابعة بحساب Google
          </button>
        )}
      </div>

      <button
        type="button"
        onClick={() => run(() => login(DEMO.email, DEMO.password))}
        disabled={busy}
        className="relative mt-3 flex items-center justify-center gap-2 rounded-2xl border border-qurb/25 bg-qurb/10 py-3 text-sm font-bold text-qurb-soft transition active:scale-[0.99]"
      >
        <Sparkles size={16} />
        تجربة سريعة بحساب جاهز
      </button>

      <p className="mt-4 text-center text-[11px] leading-relaxed text-slate-600">
        حساب التجربة: qurb@demo.app — كلمة المرور: qurb1234
      </p>

      {isNative() && (
        <div className="mt-6">
          <button
            type="button"
            onClick={() => setServerOpen((current) => !current)}
            className="mx-auto flex items-center gap-1.5 text-[12px] text-slate-500"
          >
            <Server size={13} />
            عنوان الخادم
          </button>
          {serverOpen && (
            <div className="mt-2 flex gap-2">
              <input
                className="field py-2.5 text-[13px]"
                placeholder="https://example.com"
                value={server}
                onChange={(event) => setServer(event.target.value)}
                dir="ltr"
              />
              <button
                type="button"
                onClick={() => {
                  saveServerUrl(server);
                  setError('');
                  setServerOpen(false);
                }}
                className="shrink-0 rounded-2xl bg-ink-800 px-4 text-sm font-bold text-qurb"
              >
                حفظ
              </button>
            </div>
          )}
        </div>
      )}

      <p className="mt-auto pt-8 text-center text-[11px] text-slate-600">مراسلة فورية — قُرب</p>
    </div>
  );
}
