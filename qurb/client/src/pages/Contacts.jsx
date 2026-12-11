import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MessageCircle, Search, UserCheck, UserPlus } from 'lucide-react';
import Avatar from '../components/Avatar';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';

const FILTERS = [
  { id: 'all', label: 'الكل' },
  { id: 'following', label: 'أتابعهم' },
  { id: 'followers', label: 'يتابعونني' },
];

export default function Contacts() {
  const { token, user, socket } = useAuth();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [people, setPeople] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(
    async (term) => {
      try {
        const data = await api(`/api/users?q=${encodeURIComponent(term)}`, { token });
        setPeople(data);
      } catch (error) {
        setPeople([]);
      } finally {
        setLoading(false);
      }
    },
    [token]
  );

  useEffect(() => {
    let alive = true;
    const timer = setTimeout(() => alive && load(query.trim()), 220);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [query, load]);

  const toggleFollow = async (person) => {
    setBusyId(person.id);
    try {
      const updated = person.isFollowing
        ? await api(`/api/users/${person.id}/follow`, { method: 'DELETE', token })
        : await api(`/api/users/${person.id}/follow`, { method: 'POST', token });
      setPeople((current) => current.map((item) => (item.id === updated.id ? updated : item)));
    } catch (error) {
      // يبقى الزر كما هو عند فشل الشبكة
    } finally {
      setBusyId(null);
    }
  };

  const startChat = async (personId) => {
    setBusyId(personId);
    try {
      const conversation = await api('/api/conversations', { method: 'POST', body: { userId: personId }, token });
      navigate(`/chat/${conversation.id}`);
    } catch (error) {
      setBusyId(null);
    }
  };

  const visible = useMemo(() => {
    const list = people.filter((person) => {
      if (filter === 'following') return person.isFollowing;
      if (filter === 'followers') return person.followsMe;
      return true;
    });

    return list.sort((a, b) => {
      const rank = (person) => (person.followsMe && !person.isFollowing ? 0 : person.isFollowing ? 1 : 2);
      return rank(a) - rank(b) || a.name.localeCompare(b.name, 'ar');
    });
  }, [people, filter]);

  const followBack = visible.filter((person) => person.followsMe && !person.isFollowing).length;

  return (
    <div className="flex flex-1 flex-col">
      <header className="sticky top-0 z-10 border-b border-white/5 bg-ink-900/90 px-4 pb-3 pt-4 backdrop-blur">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-lg font-extrabold leading-none">جهات الاتصال</h1>
            <p className="mt-1 text-[11px] text-slate-500">
              {user?.followersCount ?? 0} متابع · {user?.followingCount ?? 0} أتابع
            </p>
          </div>
          <Avatar user={user} size={38} online={Boolean(socket?.connected)} />
        </div>

        <div className="relative mt-3">
          <Search className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-500" size={16} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="ابحث بالاسم أو اسم المستخدم"
            className="field py-2.5 pr-10 text-[14px]"
          />
        </div>

        <div className="mt-3 flex gap-2">
          {FILTERS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={`rounded-full px-3.5 py-1.5 text-[12px] font-bold transition ${
                filter === item.id ? 'bg-qurb text-ink-950' : 'bg-ink-850 text-slate-400'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      <main className="flex-1 px-2 pb-6 pt-2">
        {followBack > 0 && filter === 'all' && (
          <p className="mx-2 mb-1 rounded-2xl bg-qurb/10 px-3 py-2 text-[12px] font-bold text-qurb">
            {followBack === 1 ? 'شخص واحد يتابعك — رد المتابعة لتبدأ' : `${followBack} أشخاص يتابعونك — رد المتابعة`}
          </p>
        )}

        {loading ? (
          <p className="mt-10 text-center text-sm text-slate-500">جارٍ التحميل...</p>
        ) : visible.length === 0 ? (
          <p className="mt-10 px-8 text-center text-sm leading-relaxed text-slate-500">
            {query.trim() ? 'لا يوجد أحد بهذا الاسم' : 'لا توجد جهات اتصال في هذا القسم بعد'}
          </p>
        ) : (
          <ul>
            {visible.map((person) => {
              const busy = busyId === person.id;
              const followBackLabel = person.followsMe && !person.isFollowing;

              return (
                <li key={person.id} className="flex items-center gap-2 rounded-2xl px-2 py-2.5 transition hover:bg-white/5">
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
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleFollow(person)}
                    disabled={busy}
                    className={`flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-[12px] font-extrabold transition disabled:opacity-60 ${
                      person.isFollowing
                        ? 'border border-white/10 bg-ink-850 text-slate-300'
                        : 'bg-qurb text-ink-950'
                    }`}
                  >
                    {person.isFollowing ? <UserCheck size={14} /> : <UserPlus size={14} />}
                    {busy ? '...' : person.isFollowing ? 'متابَع' : followBackLabel ? 'رد المتابعة' : 'متابعة'}
                  </button>

                  <button
                    type="button"
                    onClick={() => startChat(person.id)}
                    disabled={busy}
                    aria-label={`مراسلة ${person.name}`}
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-ink-850 text-qurb transition disabled:opacity-60"
                  >
                    <MessageCircle size={17} />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </main>
    </div>
  );
}
