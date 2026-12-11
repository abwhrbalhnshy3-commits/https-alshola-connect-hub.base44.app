import { NavLink } from 'react-router-dom';
import { CircleDashed, MessageCircle, Phone, Settings } from 'lucide-react';
import { useChat } from '../ChatContext';

const ITEMS = [
  { to: '/chats', icon: MessageCircle, label: 'المحادثات' },
  { to: '/status', icon: CircleDashed, label: 'الحالات' },
  { to: '/calls', icon: Phone, label: 'المكالمات' },
  { to: '/settings', icon: Settings, label: 'الإعدادات' },
];

export default function BottomTabs() {
  const { unread } = useChat();

  return (
    <nav className="fixed bottom-0 inset-x-0 z-40">
      <div className="mx-auto max-w-[480px] bg-white dark:bg-wa-panel2 border-t border-black/5 dark:border-white/5 safe-bottom shadow-[0_-2px_10px_rgba(0,0,0,0.06)]">
        <div className="flex items-center justify-around h-16">
          {ITEMS.map(({ to, icon: Icon, label }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `relative flex flex-col items-center gap-0.5 px-5 py-1.5 rounded-xl transition-colors ${
                  isActive ? 'text-wa-teal dark:text-wa-green' : 'text-slate-400 dark:text-slate-500'
                }`
              }
            >
              <span className="relative">
                <Icon className="w-6 h-6" strokeWidth={2} />
                {to === '/chats' && unread > 0 && (
                  <span className="absolute -top-1.5 -left-2 min-w-[17px] h-[17px] px-1 rounded-full bg-wa-green text-white text-[10px] font-bold flex items-center justify-center">
                    {unread > 99 ? '99+' : unread}
                  </span>
                )}
              </span>
              <span className="text-[11px] font-medium">{label}</span>
            </NavLink>
          ))}
        </div>
      </div>
    </nav>
  );
}
