import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Trash2, X } from 'lucide-react';
import Avatar from '../components/Avatar';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { timeAgo } from '../lib/format';

const DURATION = 6000;

export default function Status() {
  const { token, user } = useAuth();
  const [mine, setMine] = useState([]);
  const [feed, setFeed] = useState([]);
  const [loading, setLoading] = useState(true);
  const [composing, setComposing] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [viewing, setViewing] = useState(null);

  const load = useCallback(async () => {
    try {
      const data = await api('/api/statuses', { token });
      setMine(data.mine || []);
      setFeed(data.feed || []);
    } catch (error) {
      setMine([]);
      setFeed([]);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  const markSeen = useCallback(
    async (status) => {
      if (!status || status.mine) return;
      try {
        await api(`/api/statuses/${status.id}/view`, { method: 'POST', token });
        setFeed((current) =>
          current.map((group) =>
            group.statuses.some((item) => item.id === status.id)
              ? { ...group, unseen: Math.max(0, group.unseen - 1), statuses: group.statuses.map((item) => (item.id === status.id ? { ...item, seen: true } : item)) }
              : group
          )
        );
      } catch (error) {
        // لا نعطّل العرض عند فشل تعليم المشاهدة
      }
    },
    [token]
  );

  useEffect(() => {
    if (!viewing) return undefined;
    const current = viewing.statuses[viewing.index];
    markSeen(current);
    const timer = setTimeout(() => {
      setViewing((state) => {
        if (!state) return null;
        if (state.index + 1 < state.statuses.length) return { ...state, index: state.index + 1 };
        return null;
      });
    }, DURATION);
    return () => clearTimeout(timer);
  }, [viewing, markSeen]);

  const publish = async () => {
    const body = text.trim();
    if (!body) return;
    setBusy(true);
    try {
      await api('/api/statuses', { method: 'POST', body: { body }, token });
      setText('');
      setComposing(false);
      await load();
    } catch (error) {
      // يبقى النص للتعديل
    } finally {
      setBusy(false);
    }
  };

  const removeMine = async (id) => {
    try {
      await api(`/api/statuses/${id}`, { method: 'DELETE', token });
      setViewing(null);
      await load();
    } catch (error) {
      // تجاهل
    }
  };

  const current = viewing ? viewing.statuses[viewing.index] : null;

  return (
    <div className="flex flex-1 flex-col">
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-white/5 bg-ink-900/90 px-4 pb-3 pt-4 backdrop-blur">
        <div>
          <h1 className="text-lg font-extrabold leading-none">الحالة</h1>
          <p className="mt-1 text-[11px] text-slate-500">تختفي تلقائياً بعد 24 ساعة</p>
        </div>
        <button
          type="button"
          onClick={() => setComposing(true)}
          aria-label="إضافة حالة"
          className="grid h-10 w-10 place-items-center rounded-full bg-qurb text-ink-950 shadow-glow transition active:scale-95"
        >
          <Plus size={20} />
        </button>
      </header>

      <main className="flex-1 px-2 pb-6 pt-3">
        <button
          type="button"
          onClick={() => (mine.length ? setViewing({ title: 'حالتي', statuses: mine, index: 0, mine: true }) : setComposing(true))}
          className="flex w-full items-center gap-3 rounded-2xl px-2 py-2.5 text-right transition hover:bg-white/5"
        >
          <div className="relative">
            <Avatar user={user} size={52} />
            {mine.length > 0 && (
              <span className="absolute -bottom-0.5 -left-0.5 grid h-5 w-5 place-items-center rounded-full border-2 border-ink-900 bg-qurb text-[10px] font-extrabold text-ink-950">
                {mine.length}
              </span>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-bold">حالتي</p>
            <p className="truncate text-[12px] text-slate-500">
              {mine.length ? `${mine.length} تحديث · ${timeAgo(mine[mine.length - 1].createdAt)}` : 'أضف تحديثاً يظهر لمتابعيك'}
            </p>
          </div>
          <span className="rounded-full bg-ink-850 px-3 py-1.5 text-[12px] font-bold text-qurb">
            {mine.length ? 'عرض' : 'إضافة'}
          </span>
        </button>

        <div className="mb-1 mt-4 flex items-center justify-between px-2">
          <p className="text-[12px] font-bold text-slate-500">تحديثات المتابَعين</p>
          <p className="text-[11px] text-slate-600">{feed.length}</p>
        </div>

        {loading ? (
          <p className="mt-8 text-center text-sm text-slate-500">جارٍ التحميل...</p>
        ) : feed.length === 0 ? (
          <p className="mt-8 px-8 text-center text-sm leading-relaxed text-slate-500">
            لا تحديثات من متابَعيك بعد. تابع أشخاصاً من جهات الاتصال لترى حالاتهم هنا.
          </p>
        ) : (
          <ul>
            {feed.map((group) => (
              <li key={group.user.id}>
                <button
                  type="button"
                  onClick={() => setViewing({ title: group.user.name, statuses: group.statuses, index: 0, mine: false, user: group.user })}
                  className="flex w-full items-center gap-3 rounded-2xl px-2 py-2.5 text-right transition hover:bg-white/5"
                >
                  <span className={`rounded-full p-[2px] ${group.unseen ? 'bg-qurb' : 'bg-white/15'}`}>
                    <span className="block rounded-full border-2 border-ink-900">
                      <Avatar user={group.user} size={48} />
                    </span>
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold">{group.user.name}</p>
                    <p className="truncate text-[12px] text-slate-500">
                      {timeAgo(group.statuses[group.statuses.length - 1].createdAt)} · {group.statuses.length} تحديث
                    </p>
                  </div>
                  {group.unseen > 0 && (
                    <span className="grid h-5 min-w-5 place-items-center rounded-full bg-qurb px-1.5 text-[11px] font-extrabold text-ink-950">
                      {group.unseen}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}
      </main>

      {composing && (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/70 p-4 backdrop-blur-sm sm:items-center">
          <div className="card w-full max-w-[440px] p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-extrabold">حالة جديدة</h2>
              <button type="button" onClick={() => setComposing(false)} aria-label="إغلاق" className="text-slate-400">
                <X size={18} />
              </button>
            </div>
            <textarea
              autoFocus
              value={text}
              onChange={(event) => setText(event.target.value)}
              maxLength={280}
              rows={4}
              placeholder="بماذا تفكر؟"
              className="field resize-none text-[15px]"
            />
            <div className="mt-1 flex items-center justify-between">
              <span className="text-[11px] text-slate-500">{text.length}/280</span>
              <button
                type="button"
                onClick={publish}
                disabled={busy || !text.trim()}
                className="rounded-2xl bg-qurb px-5 py-2 text-sm font-extrabold text-ink-950 disabled:opacity-50"
              >
                {busy ? '...' : 'نشر'}
              </button>
            </div>
          </div>
        </div>
      )}

      {viewing && current && (
        <div className="fixed inset-0 z-50 flex flex-col bg-black">
          <div className="flex gap-1 px-2 pt-2">
            {viewing.statuses.map((status, index) => (
              <span
                key={status.id}
                className={`h-1 flex-1 rounded-full ${index <= viewing.index ? 'bg-white' : 'bg-white/25'}`}
              />
            ))}
          </div>

          <div className="flex items-center gap-3 px-4 py-3">
            <Avatar user={viewing.mine ? user : viewing.user} size={38} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-white">{viewing.title}</p>
              <p className="text-[11px] text-white/60">{timeAgo(current.createdAt)}</p>
            </div>
            {viewing.mine && (
              <button
                type="button"
                onClick={() => removeMine(current.id)}
                aria-label="حذف الحالة"
                className="grid h-9 w-9 place-items-center rounded-full text-white/70 transition hover:bg-white/10"
              >
                <Trash2 size={17} />
              </button>
            )}
            <button
              type="button"
              onClick={() => setViewing(null)}
              aria-label="إغلاق"
              className="grid h-9 w-9 place-items-center rounded-full text-white/70 transition hover:bg-white/10"
            >
              <X size={19} />
            </button>
          </div>

          <div
            className="relative flex flex-1 items-center justify-center px-8"
            style={{ background: `linear-gradient(160deg, ${current.color}33, #000 70%)` }}
            onClick={(event) => {
              const rect = event.currentTarget.getBoundingClientRect();
              const next = event.clientX - rect.left < rect.width / 2 ? viewing.index + 1 : viewing.index - 1;
              setViewing((state) => {
                if (!state) return null;
                if (next >= state.statuses.length) return null;
                if (next < 0) return { ...state, index: 0 };
                return { ...state, index: next };
              });
            }}
          >
            <p className="max-w-[420px] text-center text-2xl font-extrabold leading-relaxed text-white drop-shadow-lg">
              {current.body}
            </p>

            <button
              type="button"
              aria-label="السابق"
              onClick={(event) => {
                event.stopPropagation();
                setViewing((state) => (state && state.index > 0 ? { ...state, index: state.index - 1 } : state));
              }}
              className="absolute right-1 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full text-white/40"
            >
              <ChevronRight size={20} />
            </button>
            <button
              type="button"
              aria-label="التالي"
              onClick={(event) => {
                event.stopPropagation();
                setViewing((state) => {
                  if (!state) return null;
                  if (state.index + 1 >= state.statuses.length) return null;
                  return { ...state, index: state.index + 1 };
                });
              }}
              className="absolute left-1 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full text-white/40"
            >
              <ChevronLeft size={20} />
            </button>
          </div>

          {viewing.mine && (
            <p className="bg-black px-4 py-3 text-center text-[12px] text-white/60">
              شاهدها {current.views ?? 0} من متابعيك
            </p>
          )}
        </div>
      )}
    </div>
  );
}
