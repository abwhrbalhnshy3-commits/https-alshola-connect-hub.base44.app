import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowRight, MessageCircle, UserCheck, UserPlus } from 'lucide-react';
import Avatar from '../components/Avatar';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { presenceText } from '../lib/format';
import { usePresence } from '../lib/presence';

export default function UserProfile() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { token, user: me, socket } = useAuth();
  const [person, setPerson] = useState(null);
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState(false);
  const online = usePresence(socket);
  const isOnline = online.includes(Number(id));

  useEffect(() => {
    let alive = true;
    api(`/api/users/${id}`, { token })
      .then((data) => alive && setPerson(data))
      .catch(() => alive && setMissing(true));
    return () => {
      alive = false;
    };
  }, [id, token]);

  const toggleFollow = async () => {
    if (!person) return;
    setBusy(true);
    try {
      const updated = person.isFollowing
        ? await api(`/api/users/${person.id}/follow`, { method: 'DELETE', token })
        : await api(`/api/users/${person.id}/follow`, { method: 'POST', token });
      setPerson(updated);
    } catch (error) {
      // تجاهل خطأ الشبكة المؤقت
    } finally {
      setBusy(false);
    }
  };

  const startChat = async () => {
    setBusy(true);
    try {
      const conversation = await api('/api/conversations', { method: 'POST', body: { userId: person.id }, token });
      navigate(`/chat/${conversation.id}`);
    } catch (error) {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-[100dvh] flex-col">
      <header className="flex items-center gap-2 border-b border-white/5 px-3 py-3">
        <button
          type="button"
          onClick={() => navigate(-1)}
          aria-label="رجوع"
          className="grid h-9 w-9 place-items-center rounded-full text-slate-300 transition hover:bg-white/5"
        >
          <ArrowRight size={20} />
        </button>
        <h1 className="text-base font-extrabold">الملف الشخصي</h1>
      </header>

      {missing ? (
        <p className="mt-16 px-8 text-center text-sm text-slate-500">هذا المستخدم غير موجود</p>
      ) : !person ? (
        <p className="mt-16 text-center text-sm text-slate-500">جارٍ التحميل...</p>
      ) : (
        <main className="flex-1 space-y-5 px-5 py-6">
          <div className="flex flex-col items-center">
            <Avatar user={person} size={92} online={isOnline} />
            <p className="mt-3 text-xl font-extrabold">{person.name}</p>
            <p className="text-[12px] text-slate-500" dir="ltr">
              @{person.username}
            </p>
            <p className="mt-2 text-center text-[13px] text-slate-400">{person.about}</p>
            <p className="mt-1 text-[11px] text-slate-500">{presenceText(person.lastSeen, isOnline)}</p>
            {person.followsMe && (
              <span className="mt-2 rounded-full bg-qurb/10 px-3 py-1 text-[11px] font-bold text-qurb">يتابعك</span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="card p-3 text-center">
              <p className="text-lg font-extrabold">{person.followersCount}</p>
              <p className="text-[11px] text-slate-500">متابع</p>
            </div>
            <div className="card p-3 text-center">
              <p className="text-lg font-extrabold">{person.followingCount}</p>
              <p className="text-[11px] text-slate-500">يتابع</p>
            </div>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={toggleFollow}
              disabled={busy}
              className={`flex flex-1 items-center justify-center gap-2 rounded-2xl py-3 text-sm font-extrabold transition disabled:opacity-60 ${
                person.isFollowing ? 'border border-white/10 bg-ink-850 text-slate-200' : 'bg-qurb text-ink-950 shadow-glow'
              }`}
            >
              {person.isFollowing ? <UserCheck size={16} /> : <UserPlus size={16} />}
              {person.isFollowing ? 'إلغاء المتابعة' : person.followsMe ? 'رد المتابعة' : 'متابعة'}
            </button>
            <button
              type="button"
              onClick={startChat}
              disabled={busy || person.id === me?.id}
              className="flex flex-1 items-center justify-center gap-2 rounded-2xl border border-white/10 bg-ink-850 py-3 text-sm font-extrabold text-qurb transition disabled:opacity-50"
            >
              <MessageCircle size={16} />
              مراسلة
            </button>
          </div>
        </main>
      )}
    </div>
  );
}
