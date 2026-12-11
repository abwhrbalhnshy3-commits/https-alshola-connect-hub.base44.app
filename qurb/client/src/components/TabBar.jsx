import { NavLink } from 'react-router-dom';
import { CircleDashed, MessageCircle, Settings, Users } from 'lucide-react';

const TABS = [
  { to: '/', label: 'المحادثات', icon: MessageCircle },
  { to: '/status', label: 'الحالة', icon: CircleDashed },
  { to: '/contacts', label: 'جهات الاتصال', icon: Users },
  { to: '/settings', label: 'الإعدادات', icon: Settings },
];

export default function TabBar() {
  return (
    <nav className="safe-bottom sticky bottom-0 z-20 border-t border-white/5 bg-ink-900/95 backdrop-blur">
      <div className="grid grid-cols-4">
        {TABS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              `flex flex-col items-center gap-1 py-2.5 text-[11px] font-bold transition ${
                isActive ? 'text-qurb' : 'text-slate-500 hover:text-slate-300'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className={`grid h-8 w-12 place-items-center rounded-full transition ${
                    isActive ? 'bg-qurb/15' : ''
                  }`}
                >
                  <Icon size={21} strokeWidth={isActive ? 2.4 : 2} />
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
