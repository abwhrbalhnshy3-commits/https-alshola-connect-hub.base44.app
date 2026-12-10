import { useState } from 'react';
import { Eye, EyeOff, Server, Sparkles } from 'lucide-react';
import LogoMark from '../components/LogoMark';
import { useAuth } from '../context/AuthContext';
import { getServerUrl, isNative, saveServerUrl } from '../lib/config';

const DEMO = { email: 'qurb@demo.app', password: 'qurb1234' };

export default function Auth() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', username: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [serverOpen, setServerOpen] = useState(false);
  const [server, setServer] = useState(getServerUrl());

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

  const submit = (event) => {
    event.preventDefault();
    if (mode === 'login') run(() => login(form.email.trim(), form.password));
    else run(() => register({ ...form, name: form.name.trim(), username: form.username.trim(), email: form.email.trim() }));
  };

  return (
    <div className="relative flex min-h-[100dvh] flex-col overflow-y-auto px-6 pb-8 pt-14">
      <div className="pointer-events-none absolute -top-24 left-1/2 h-64 w-64 -translate-x-1/2 rounded-full bg-qurb/20 blur-3xl" />

      <div className="relative flex flex-col items-center text-center">
        <LogoMark size={76} />
        <h1 className="mt-5 text-4xl font-extrabold tracking-tight">قُرب</h1>
        <p className="mt-2 text-sm text-slate-400">قريبون من بعضنا، دائماً.</p>
      </div>

      <div className="relative mt-9 grid grid-cols-2 gap-1 rounded-2xl border border-white/5 bg-ink-850 p-1">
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

      <form onSubmit={submit} className="relative mt-5 space-y-3">
        {mode === 'register' && (
          <>
            <input className="field" placeholder="الاسم الكامل" value={form.name} onChange={update('name')} autoComplete="name" />
            <input className="field" placeholder="اسم المستخدم (بالإنجليزية)" value={form.username} onChange={update('username')} autoComplete="username" dir="ltr" />
          </>
        )}

        <input
          className="field"
          placeholder={mode === 'login' ? 'البريد الإلكتروني أو اسم المستخدم' : 'البريد الإلكتروني'}
          value={form.email}
          onChange={update('email')}
          autoComplete="email"
          dir="ltr"
        />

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

      <button
        type="button"
        onClick={() => run(() => login(DEMO.email, DEMO.password))}
        disabled={busy}
        className="mt-3 flex items-center justify-center gap-2 rounded-2xl border border-qurb/25 bg-qurb/10 py-3 text-sm font-bold text-qurb-soft transition active:scale-[0.99]"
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

      <p className="mt-auto pt-10 text-center text-[11px] text-slate-600">مراسلة فورية — قُرب</p>
    </div>
  );
}
