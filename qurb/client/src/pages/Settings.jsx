import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Bell, KeyRound, Lock, LogOut, Save, Server } from 'lucide-react';
import Avatar from '../components/Avatar';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { getServerUrl, isNative, saveServerUrl } from '../lib/config';

const COLORS = ['#2DD4BF', '#60A5FA', '#F472B6', '#FBBF24', '#A78BFA', '#34D399', '#FB7185', '#38BDF8'];

function Toggle({ checked, onChange, disabled }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-11 shrink-0 rounded-full transition disabled:opacity-50 ${
        checked ? 'bg-qurb' : 'bg-ink-700'
      }`}
    >
      <span
        className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${checked ? 'right-0.5' : 'right-[22px]'}`}
      />
    </button>
  );
}

export default function Settings() {
  const { user, token, patchUser, logout } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: user?.name || '', about: user?.about || '', color: user?.color || COLORS[0] });
  const [server, setServer] = useState(getServerUrl());
  const [notify, setNotify] = useState(localStorage.getItem('qurb.notify') === '1');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [pass, setPass] = useState({ current: '', next: '', confirm: '' });
  const [passBusy, setPassBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    setStatus('');
    try {
      await patchUser(form);
      setStatus('تم حفظ التغييرات');
    } catch (error) {
      setStatus(error.message);
    } finally {
      setBusy(false);
    }
  };

  const changePassword = async () => {
    if (pass.next.length < 6) {
      setStatus('كلمة المرور الجديدة 6 أحرف على الأقل');
      return;
    }
    if (pass.next !== pass.confirm) {
      setStatus('كلمتا المرور غير متطابقتين');
      return;
    }

    setPassBusy(true);
    setStatus('');
    try {
      await api('/api/auth/password', {
        method: 'POST',
        body: { currentPassword: pass.current, newPassword: pass.next },
        token,
      });
      setPass({ current: '', next: '', confirm: '' });
      setStatus('تم تحديث كلمة المرور');
    } catch (error) {
      setStatus(error.message);
    } finally {
      setPassBusy(false);
    }
  };

  const savePrivacy = async (payload) => {
    try {
      await patchUser(payload);
    } catch (error) {
      setStatus(error.message);
    }
  };

  const toggleNotify = async (next) => {
    if (next && typeof Notification !== 'undefined' && Notification.permission === 'default') {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        setStatus('لم يُسمح بالإشعارات من المتصفح');
        return;
      }
    }
    localStorage.setItem('qurb.notify', next ? '1' : '0');
    setNotify(next);
  };

  return (
    <div className="flex flex-1 flex-col">
      <header className="sticky top-0 z-10 flex items-center gap-2 border-b border-white/5 bg-ink-900/90 px-3 pb-3 pt-4 backdrop-blur">
        <button
          type="button"
          onClick={() => navigate(-1)}
          aria-label="رجوع"
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-slate-300 transition hover:bg-white/5"
        >
          <ArrowRight size={20} />
        </button>
        <div>
          <h1 className="text-lg font-extrabold leading-none">الإعدادات</h1>
          <p className="mt-1 text-[11px] text-slate-500">حسابك وخصوصيتك وتفضيلاتك</p>
        </div>
      </header>

      <main className="flex-1 space-y-4 px-4 pb-8 pt-4">
        <section className="card p-4">
          <div className="flex items-center gap-3">
            <Avatar user={{ ...user, color: form.color }} size={60} />
            <div className="min-w-0">
              <p className="truncate text-base font-extrabold">{form.name || user?.name}</p>
              <p className="text-[12px] text-slate-500" dir="ltr">
                @{user?.username}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                {user?.followersCount ?? 0} متابع · {user?.followingCount ?? 0} أتابع
              </p>
            </div>
          </div>

          <div className="mt-4 space-y-3">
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
            <button type="button" onClick={save} disabled={busy} className="btn-primary flex items-center justify-center gap-2">
              <Save size={16} />
              {busy ? 'لحظة...' : 'حفظ التغييرات'}
            </button>
            {status && <p className="text-center text-[12px] text-qurb">{status}</p>}
          </div>
        </section>

        <section className="card divide-y divide-white/5">
          <div className="px-4 pt-4 pb-2 text-[12px] font-bold text-slate-400">معلومات الحساب</div>
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <p className="text-sm font-bold">اسم المستخدم</p>
            <p className="truncate text-[13px] text-slate-400" dir="ltr">
              @{user?.username}
            </p>
          </div>
          {user?.phone && (
            <div className="flex items-center justify-between gap-3 px-4 py-3">
              <p className="text-sm font-bold">رقم الهاتف</p>
              <p className="text-[13px] tabular-nums text-slate-400" dir="ltr">
                +{user.phone}
              </p>
            </div>
          )}
          {user?.email && (
            <div className="flex items-center justify-between gap-3 px-4 py-3">
              <p className="text-sm font-bold">البريد الإلكتروني</p>
              <p className="truncate text-[13px] text-slate-400" dir="ltr">
                {user.email}
              </p>
            </div>
          )}
        </section>

        <section className="card p-4">
          <div className="flex items-center gap-2 text-[12px] font-bold text-slate-400">
            <KeyRound size={14} />
            {user?.hasPassword === false ? 'تعيين كلمة مرور' : 'تغيير كلمة المرور'}
          </div>
          <div className="mt-3 space-y-2.5">
            {user?.hasPassword !== false && (
              <input
                className="field py-2.5 text-[14px]"
                type="password"
                placeholder="كلمة المرور الحالية"
                autoComplete="current-password"
                value={pass.current}
                onChange={(event) => setPass({ ...pass, current: event.target.value })}
                dir="ltr"
              />
            )}
            <input
              className="field py-2.5 text-[14px]"
              type="password"
              placeholder="كلمة المرور الجديدة"
              autoComplete="new-password"
              value={pass.next}
              onChange={(event) => setPass({ ...pass, next: event.target.value })}
              dir="ltr"
            />
            <input
              className="field py-2.5 text-[14px]"
              type="password"
              placeholder="تأكيد كلمة المرور الجديدة"
              autoComplete="new-password"
              value={pass.confirm}
              onChange={(event) => setPass({ ...pass, confirm: event.target.value })}
              dir="ltr"
            />
            <button
              type="button"
              onClick={changePassword}
              disabled={passBusy || !pass.next}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-ink-800 py-2.5 text-sm font-bold text-qurb transition disabled:opacity-50"
            >
              <Save size={15} />
              {passBusy ? '...' : 'تحديث كلمة المرور'}
            </button>
          </div>
        </section>

        <section className="card divide-y divide-white/5">
          <div className="flex items-center gap-2 px-4 pt-4 pb-2 text-[12px] font-bold text-slate-400">
            <Lock size={14} />
            الخصوصية
          </div>
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <div>
              <p className="text-sm font-bold">إشعارات القراءة</p>
              <p className="text-[11px] text-slate-500">عند الإيقاف لن يرى الآخرون علامتي القراءة</p>
            </div>
            <Toggle checked={user?.readReceipts !== false} onChange={(next) => savePrivacy({ readReceipts: next })} />
          </div>
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <div>
              <p className="text-sm font-bold">آخر ظهور</p>
              <p className="text-[11px] text-slate-500">عند الإيقاف يُخفى وقت آخر ظهور عن الآخرين</p>
            </div>
            <Toggle checked={user?.showLastSeen !== false} onChange={(next) => savePrivacy({ showLastSeen: next })} />
          </div>
        </section>

        <section className="card divide-y divide-white/5">
          <div className="flex items-center gap-2 px-4 pt-4 pb-2 text-[12px] font-bold text-slate-400">
            <Bell size={14} />
            الإشعارات
          </div>
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <div>
              <p className="text-sm font-bold">إشعارات الرسائل</p>
              <p className="text-[11px] text-slate-500">تنبيه عند وصول رسالة والتطبيق في الخلفية</p>
            </div>
            <Toggle checked={notify} onChange={toggleNotify} />
          </div>
        </section>

        {isNative() && (
          <section className="card p-4">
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
          </section>
        )}

        <button
          type="button"
          onClick={logout}
          className="flex w-full items-center justify-center gap-2 rounded-2xl border border-rose-500/20 bg-rose-500/10 py-3 text-sm font-bold text-rose-300"
        >
          <LogOut size={16} />
          تسجيل الخروج
        </button>

        <p className="text-center text-[11px] text-slate-600">قُرب · الإصدار 1.3.0</p>
      </main>
    </div>
  );
}
