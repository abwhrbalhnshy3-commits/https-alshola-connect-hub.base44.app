import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Search } from 'lucide-react';
import Avatar from '../components/Avatar';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';

export default function NewChat() {
  const { token } = useAuth();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    let alive = true;
    const timer = setTimeout(() => {
      api(`/api/users?q=${encodeURIComponent(query.trim())}`, { token })
        .then((data) => alive && setUsers(data))
        .catch(() => alive && setUsers([]))
        .finally(() => alive && setLoading(false));
    }, 220);

    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [query, token]);

  const start = async (userId) => {
    setBusyId(userId);
    try {
      const conversation = await api('/api/conversations', { method: 'POST', body: { userId }, token });
      navigate(`/chat/${conversation.id}`, { replace: true });
    } catch (error) {
      setBusyId(null);
    }
  };

  return (
    <div className="flex min-h-[100dvh] flex-col">
      <header className="sticky top-0 z-10 border-b border-white/5 bg-ink-900/90 px-3 pb-3 pt-4 backdrop-blur">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('/')}
            aria-label="رجوع"
            className="grid h-9 w-9 place-items-center rounded-full text-slate-300 transition hover:bg-white/5"
          >
            <ArrowRight size={20} />
          </button>
          <h1 className="text-base font-extrabold">محادثة جديدة</h1>
        </div>

        <div className="relative mt-3">
          <Search className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-500" size={16} />
          <input
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="ابحث بالاسم أو اسم المستخدم"
            className="field py-2.5 pr-10 text-[14px]"
          />
        </div>
      </header>

      <main className="flex-1 px-2 pb-6 pt-2">
        {loading ? (
          <p className="mt-10 text-center text-sm text-slate-500">جارٍ البحث...</p>
        ) : users.length === 0 ? (
          <p className="mt-10 px-8 text-center text-sm text-slate-500">لا يوجد مستخدمون بهذا الاسم</p>
        ) : (
          <ul>
            {users.map((person) => (
              <li key={person.id}>
                <button
                  type="button"
                  onClick={() => start(person.id)}
                  disabled={busyId === person.id}
                  className="flex w-full items-center gap-3 rounded-2xl px-2 py-2.5 text-right transition hover:bg-white/5 disabled:opacity-60"
                >
                  <Avatar user={person} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold">{person.name}</p>
                    <p className="truncate text-[12px] text-slate-500" dir="ltr">
                      @{person.username}
                    </p>
                  </div>
                  <span className="text-[11px] font-bold text-qurb">
                    {busyId === person.id ? '...' : 'مراسلة'}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}
