import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, LogOut, Server } from 'lucide-react';
import Avatar from '../components/Avatar';
import { useAuth } from '../context/AuthContext';
import { getServerUrl, isNative, saveServerUrl } from '../lib/config';

const COLORS = ['#2DD4BF', '#60A5FA', '#F472B6', '#FBBF24', '#A78BFA', '#34D399', '#FB7185', '#38BDF8'];

export default function Profile() {
  const { user, logout, patchUser } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: user?.name || '', about: user?.about || '', color: user?.color || COLORS[0] });
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [server, setServer] = useState(getServerUrl());

  const save = async () => {
    setBusy(true);
    setStatus('');
    try {
      await patchUser(form);
      setStatus('تم الحفظ');
    } catch (error) {
      setStatus(error.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-[100dvh] flex-col">
      <header className="flex items-center gap-2 border-b border-white/5 px-3 py-3">
        <button
          type="button"
          onClick={() => navigate('/')}
          aria-label="رجوع"
          className="grid h-9 w-9 place-items-center rounded-full text-slate-300 transition hover:bg-white/5"
        >
          <ArrowRight size={20} />
        </button>
        <h1 className="text-base font-extrabold">ملفي</h1>
      </header>

      <main className="flex-1 space-y-5 px-5 py-6">
        <div className="flex flex-col items-center">
          <Avatar user={{ ...user, color: form.color }} size={88} />
          <p className="mt-3 text-lg font-extrabold">{form.name || user?.name}</p>
          <p className="text-[12px] text-slate-500" dir="ltr">
            @{user?.username}
          </p>
        </div>

        <div className="space-y-3">
          <div>
            <label className="mb-1.5 block text-[12px] font-bold text-slate-400">الاسم</label>
            <input className="field" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
          </div>

          <div>
            <label className="mb-1.5 block text-[12px] font-bold text-slate-400">نبذة</label>
            <input
              className="field"
              value={form.about}
              maxLength={120}
              onChange={(event) => setForm({ ...form, about: event.target.value })}
            />
          </div>

          <div>
            <label className="mb-2 block text-[12px] font-bold text-slate-400">لون الحساب</label>
            <div className="flex flex-wrap gap-2">
              {COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  aria-label={color}
                  onClick={() => setForm({ ...form, color })}
                  className={`h-9 w-9 rounded-full transition ${
                    form.color === color ? 'ring-2 ring-white ring-offset-2 ring-offset-ink-900' : ''
                  }`}
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
          </div>

          <button type="button" onClick={save} disabled={busy} className="btn-primary">
            {busy ? 'لحظة...' : 'حفظ التغييرات'}
          </button>
          {status && <p className="text-center text-[12px] text-qurb">{status}</p>}
        </div>

        {isNative() && (
          <div className="card p-4">
            <div className="flex items-center gap-2 text-[13px] font-bold text-slate-300">
              <Server size={15} />
              عنوان الخادم
            </div>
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
                  setServer(saveServerUrl(server));
                  setStatus('تم حفظ عنوان الخادم');
                }}
                className="shrink-0 rounded-2xl bg-ink-800 px-4 text-sm font-bold text-qurb"
              >
                حفظ
              </button>
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
              عنوان خادم قُرب الذي يتصل به التطبيق. اتركه فارغاً للاتصال بالخادم الافتراضي.
            </p>
          </div>
        )}

        <button
          type="button"
          onClick={logout}
          className="flex w-full items-center justify-center gap-2 rounded-2xl border border-rose-500/20 bg-rose-500/10 py-3 text-sm font-bold text-rose-300"
        >
          <LogOut size={16} />
          تسجيل الخروج
        </button>

        <p className="text-center text-[11px] text-slate-600">قُرب · الإصدار 1.0.0</p>
      </main>
    </div>
  );
}
