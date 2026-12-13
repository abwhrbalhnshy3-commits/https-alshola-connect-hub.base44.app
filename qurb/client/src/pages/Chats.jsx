import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MessageSquarePlus, Search } from 'lucide-react';
import Avatar from '../components/Avatar';
import LogoMark from '../components/LogoMark';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { listTime } from '../lib/format';
import { usePresence } from '../lib/presence';

export default function Chats() {
  const { token, user, socket } = useAuth();
  const [conversations, setConversations] = useState([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const online = usePresence(socket);
  const onlineIds = new Set(online);

  const load = useCallback(async () => {
    try {
      setConversations(await api('/api/conversations', { token }));
    } catch (error) {
      // تبقى القائمة كما هي عند انقطاع مؤقت
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!socket) return undefined;

    const onMessage = (message) => {
      setConversations((current) => {
        const index = current.findIndex((conversation) => conversation.id === message.conversationId);
        if (index === -1) {
          load();
          return current;
        }
        const next = [...current];
        const conversation = next[index];
        next.splice(index, 1);
        next.unshift({
          ...conversation,
          lastMessage: message,
          updatedAt: message.createdAt,
          unread: message.senderId === user.id ? conversation.unread : conversation.unread + 1,
        });
        return next;
      });
    };

    const onChanged = () => load();

    socket.on('message:new', onMessage);
    socket.on('conversation:new', onChanged);
    socket.on('conversation:deleted', onChanged);
    return () => {
      socket.off('message:new', onMessage);
      socket.off('conversation:new', onChanged);
      socket.off('conversation:deleted', onChanged);
    };
  }, [socket, user?.id, load]);

  const term = query.trim();
  const visible = term
    ? conversations.filter((conversation) => conversation.user?.name?.includes(term))
    : conversations;

  return (
    <div className="flex flex-1 flex-col">
      <header className="sticky top-0 z-10 border-b border-white/5 bg-ink-900/90 px-4 pb-3 pt-4 backdrop-blur">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <LogoMark size={38} />
            <div>
              <h1 className="text-lg font-extrabold leading-none">قُرب</h1>
              <p className="mt-1 text-[11px] text-slate-500">مراسلة فورية</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to="/new"
              aria-label="محادثة جديدة"
              className="grid h-10 w-10 place-items-center rounded-full bg-qurb text-ink-950 shadow-glow transition active:scale-95"
            >
              <MessageSquarePlus size={18} />
            </Link>
            <Link to="/profile" aria-label="ملفي الشخصي" className="rounded-full ring-2 ring-transparent transition hover:ring-white/10">
              <Avatar user={user} size={40} />
            </Link>
          </div>
        </div>

        <div className="relative mt-3">
          <Search className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-500" size={16} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="ابحث في محادثاتك"
            className="field py-2.5 pr-10 text-[14px]"
          />
        </div>
      </header>

      <main className="flex-1 px-2 pb-6">
        {loading ? (
          <div className="space-y-2 px-1 pt-3">
            {[0, 1, 2, 3].map((row) => (
              <div key={row} className="flex animate-pulse items-center gap-3 rounded-2xl p-2.5">
                <div className="h-12 w-12 rounded-full bg-ink-800" />
                <div className="flex-1 space-y-2">
                  <div className="h-3 w-1/3 rounded bg-ink-800" />
                  <div className="h-2.5 w-2/3 rounded bg-ink-850" />
                </div>
              </div>
            ))}
          </div>
        ) : visible.length === 0 ? (
          <div className="mt-16 flex flex-col items-center px-8 text-center">
            <LogoMark size={64} className="opacity-90" />
            <h2 className="mt-5 text-lg font-bold">{term ? 'لا نتائج' : 'لا محادثات بعد'}</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-500">
              {term ? 'جرّب اسماً آخر' : 'ابدأ محادثة مع من تحب، وستصل رسائلك فوراً.'}
            </p>
            {!term && (
              <Link to="/new" className="mt-5 rounded-2xl bg-qurb px-6 py-3 text-sm font-extrabold text-ink-950 shadow-glow">
                ابدأ محادثة
              </Link>
            )}
          </div>
        ) : (
          <ul className="pt-2">
            {visible.map((conversation) => (
              <li key={conversation.id}>
                <Link
                  to={`/chat/${conversation.id}`}
                  className="flex items-center gap-3 rounded-2xl px-2 py-2.5 transition hover:bg-white/5 active:bg-white/5"
                >
                  <Avatar user={conversation.user} online={onlineIds.has(conversation.user?.id)} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate font-bold">{conversation.user?.name}</p>
                      <span className={`shrink-0 text-[11px] ${conversation.unread ? 'font-bold text-qurb' : 'text-slate-500'}`}>
                        {conversation.lastMessage ? listTime(conversation.lastMessage.createdAt) : ''}
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center justify-between gap-2">
                      <p className={`truncate text-[13px] ${conversation.unread ? 'text-slate-200' : 'text-slate-400'}`}>
                        {conversation.lastMessage
                          ? `${conversation.lastMessage.senderId === user.id ? 'أنت: ' : ''}${conversation.lastMessage.body}`
                          : 'لا رسائل بعد'}
                      </p>
                      {conversation.unread > 0 && (
                        <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-qurb px-1.5 text-[11px] font-extrabold text-ink-950">
                          {conversation.unread}
                        </span>
                      )}
                    </div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}
