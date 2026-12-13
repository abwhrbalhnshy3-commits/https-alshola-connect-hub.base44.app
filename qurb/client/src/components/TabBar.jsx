import { useCallback, useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { CircleDashed, MessageCircle, Sparkles, UserRound, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';

const TABS = [
  { to: '/', label: 'المحادثات', icon: MessageCircle },
  { to: '/status', label: 'الحالة', icon: CircleDashed },
  { to: '/assistant', label: 'المساعد', icon: Sparkles },
  { to: '/contacts', label: 'الأصدقاء', icon: Users },
  { to: '/profile', label: 'ملفي', icon: UserRound },
];

export default function TabBar() {
  const { token, socket } = useAuth();
  const location = useLocation();
  const [unread, setUnread] = useState(0);

  const refresh = useCallback(() => {
    if (!token) return;
    api('/api/conversations', { token })
      .then((list) => {
        const open = location.pathname.startsWith('/chat/') ? Number(location.pathname.split('/')[2]) : null;
        setUnread(
          list.reduce((sum, conversation) => (conversation.id === open ? sum : sum + (conversation.unread || 0)), 0)
        );
      })
      .catch(() => {});
  }, [token, location.pathname]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    if (!socket) return undefined;
    let timer = null;
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(refresh, 250);
    };
    socket.on('message:new', schedule);
    socket.on('message:deleted', schedule);
    socket.on('conversation:read', schedule);
    socket.on('conversation:new', schedule);
    socket.on('conversation:deleted', schedule);
    return () => {
      clearTimeout(timer);
      socket.off('message:new', schedule);
      socket.off('message:deleted', schedule);
      socket.off('conversation:read', schedule);
      socket.off('conversation:new', schedule);
      socket.off('conversation:deleted', schedule);
    };
  }, [socket, refresh]);

  return (
    <nav className="safe-bottom sticky bottom-0 z-20 border-t border-white/5 bg-ink-900/95 backdrop-blur">
      <div className="grid grid-cols-5">
        {TABS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              `flex flex-col items-center gap-1 py-2.5 text-[10.5px] font-bold transition ${
                isActive ? 'text-qurb' : 'text-slate-500 hover:text-slate-300'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className={`relative grid h-8 w-11 place-items-center rounded-full transition ${
                    isActive ? 'bg-qurb/15' : ''
                  }`}
                >
                  <Icon size={20} strokeWidth={isActive ? 2.4 : 2} />
                  {to === '/' && unread > 0 && (
                    <span className="absolute -top-0.5 left-1 grid h-4 min-w-4 place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-extrabold leading-none text-white">
                      {unread > 99 ? '99+' : unread}
                    </span>
                  )}
                </span>
                <span>{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
