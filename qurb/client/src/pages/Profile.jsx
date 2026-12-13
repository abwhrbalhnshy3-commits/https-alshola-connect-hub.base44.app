import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, MessageCircle, PenLine, Plus, Settings, Trash2, UserRound, Users } from 'lucide-react';
import Avatar from '../components/Avatar';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { timeAgo } from '../lib/format';

const TABS = [
  { id: 'followers', label: 'المتابعون', icon: Users },
  { id: 'following', label: 'أتابع', icon: UserRound },
  { id: 'statuses', label: 'حالاتي', icon: Eye },
];

export default function Profile() {
  const { token, user, socket } = useAuth();
  const navigate = useNavigate();
  const [me, setMe] = useState(user);
  const [followers, setFollowers] = useState([]);
  const [following, setFollowing] = useState([]);
  const [statuses, setStatuses] = useState([]);
  const [tab, setTab] = useState('followers');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) setMe(user);
  }, [user]);

  const load = useCallback(async () => {
    if (!user?.id) return;
    try {
      const [profile, followersData, followingData, statusData] = await Promise.all([
        api(`/api/users/${user.id}`, { token }),
        api(`/api/users/${user.id}/followers`, { token }),
        api(`/api/users/${user.id}/following`, { token }),
        api('/api/statuses', { token }),
      ]);
      setMe((current) => ({ ...current, ...profile }));
      setFollowers(followersData || []);
      setFollowing(followingData || []);
      setStatuses(statusData.mine || []);
    } catch (error) {
      // نبقي البيانات السابقة عند فشل الشبكة
    } finally {
      setLoading(false);
    }
  }, [token, user?.id]);

  useEffect(() => {
    load();
  }, [load]);

  const startChat = async (personId) => {
    try {
      const conversation = await api('/api/conversations', { method: 'POST', body: { userId: personId }, token });
      navigate(`/chat/${conversation.id}`);
    } catch (error) {
      // تجاهل خطأ الشبكة المؤقت
    }
  };

  const removeStatus = async (id) => {
    try {
      await api(`/api/statuses/${id}`, { method: 'DELETE', token });
      setStatuses((current) => current.filter((status) => status.id !== id));
    } catch (error) {
      // تبقى الحالة في القائمة عند الفشل
    }
  };

  const counts = { followers: followers.length, following: following.length, statuses: statuses.length };

  return (
    <div className="flex flex-1 flex-col">
      <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-white/5 bg-ink-900/90 px-4 pb-3 pt-4 backdrop-blur">
        <div>
          <h1 className="text-lg font-extrabold leading-none">ملفي الشخصي</h1>
          <p className="mt-1 text-[11px] text-slate-500">حسابك ومتابعوك وحالاتك</p>
        </div>
        <Link
          to="/settings"
          aria-label="الإعدادات"
          className="grid h-10 w-10 place-items-center rounded-full bg-ink-850 text-slate-300 transition hover:text-qurb"
        >
          <Settings size={18} />
        </Link>
      </header>

      <main className="flex-1 space-y-4 px-4 pb-8 pt-4">
        <section className="card p-4">
          <div className="flex flex-col items-center text-center">
            <Avatar user={me} size={88} online={Boolean(socket?.connected)} />
            <p className="mt-3 text-xl font-extrabold">{me?.name}</p>
            <p className="text-[12px] text-slate-500" dir="ltr">
              @{me?.username}
            </p>
            <p className="mt-2 text-[13px] leading-relaxed text-slate-400">{me?.about}</p>
            {me?.phone && (
              <p className="mt-1 text-[11px] tabular-nums text-slate-500" dir="ltr">
                +{me.phone}
              </p>
            )}
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2">
            {TABS.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`rounded-2xl py-2.5 text-center transition ${
                  tab === id ? 'bg-qurb/15 ring-1 ring-qurb/40' : 'bg-ink-850'
                }`}
              >
                <p className={`text-lg font-extrabold ${tab === id ? 'text-qurb' : 'text-slate-100'}`}>{counts[id]}</p>
                <p className="text-[11px] text-slate-500">{label}</p>
              </button>
            ))}
          </div>

          <div className="mt-3 flex gap-2">
            <Link
              to="/settings"
              className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-qurb py-2.5 text-sm font-extrabold text-ink-950 shadow-glow"
            >
              <PenLine size={15} />
              تعديل الملف
            </Link>
            <Link
              to="/status"
              className="flex flex-1 items-center justify-center gap-2 rounded-2xl border border-white/10 bg-ink-850 py-2.5 text-sm font-extrabold text-qurb"
            >
              <Plus size={16} />
              حالة جديدة
            </Link>
          </div>
        </section>

        <section className="card overflow-hidden">
          <div className="flex border-b border-white/5">
            {TABS.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`flex-1 py-3 text-[12px] font-bold transition ${
                  tab === id ? 'border-b-2 border-qurb text-qurb' : 'text-slate-500'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {loading ? (
            <p className="py-10 text-center text-sm text-slate-500">جارٍ التحميل...</p>
          ) : tab === 'statuses' ? (
            statuses.length === 0 ? (
              <div className="px-6 py-10 text-center">
                <p className="text-sm text-slate-500">لا حالات منشورة الآن</p>
                <Link to="/status" className="mt-3 inline-block rounded-full bg-qurb px-4 py-2 text-[12px] font-extrabold text-ink-950">
                  انشر حالتك الأولى
                </Link>
              </div>
            ) : (
              <ul className="divide-y divide-white/5">
                {statuses.map((status) => (
                  <li key={status.id} className="flex items-start gap-3 px-4 py-3">
                    <span className="mt-1 h-9 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: status.color }} />
                    <div className="min-w-0 flex-1">
                      <p className="break-words text-[14px] font-bold text-slate-100">{status.body}</p>
                      <p className="mt-1 text-[11px] text-slate-500">
                        {timeAgo(status.createdAt)} · {status.views ?? 0} مشاهدة
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeStatus(status.id)}
                      aria-label="حذف الحالة"
                      className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-rose-300 transition hover:bg-rose-500/10"
                    >
                      <Trash2 size={15} />
                    </button>
                  </li>
                ))}
              </ul>
            )
          ) : (
            (() => {
              const list = tab === 'followers' ? followers : following;
              if (!list.length) {
                return (
                  <div className="px-6 py-10 text-center text-sm text-slate-500">
                    {tab === 'followers' ? 'لا متابعين بعد — شارك اسمك مع أصدقائك' : 'لا تتابع أحداً بعد'}
                  </div>
                );
              }
              return (
                <ul className="divide-y divide-white/5">
                  {list.map((person) => (
                    <li key={person.id} className="flex items-center gap-2 px-3 py-2.5">
                      <button
                        type="button"
                        onClick={() => navigate(`/user/${person.id}`)}
                        className="flex min-w-0 flex-1 items-center gap-3 text-right"
                      >
                        <Avatar user={person} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-bold">{person.name}</p>
                          <p className="truncate text-[12px] text-slate-500">{person.about || `@${person.username}`}</p>
                          <p className="mt-0.5 text-[11px] text-slate-600">
                            {person.followersCount} متابع · {person.followingCount} يتابع
                          </p>
                        </div>
                        {person.followsMe && !person.isFollowing && (
                          <span className="shrink-0 rounded-full bg-qurb/10 px-2 py-1 text-[10px] font-bold text-qurb">يتابعك</span>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => startChat(person.id)}
                        aria-label={`مراسلة ${person.name}`}
                        className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-ink-850 text-qurb"
                      >
                        <MessageCircle size={17} />
                      </button>
                    </li>
                  ))}
                </ul>
              );
            })()
          )}
        </section>

        <Link
          to="/settings"
          className="flex items-center justify-between rounded-2xl border border-white/5 bg-ink-850 px-4 py-3 text-sm font-bold text-slate-300"
        >
          <span className="flex items-center gap-2">
            <Settings size={16} className="text-qurb" />
            الإعدادات والخصوصية وكلمة المرور
          </span>
          <span className="text-slate-600">‹</span>
        </Link>
      </main>
    </div>
  );
}
