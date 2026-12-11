import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Archive,
  Bell,
  BellOff,
  CheckCheck,
  MessageSquarePlus,
  MoreVertical,
  Pin,
  PinOff,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import { useChat } from '../ChatContext';
import Avatar from '../components/Avatar';
import InstallBanner from '../components/InstallBanner';
import Sheet from '../components/Sheet';
import { formatChatTime, isOnline, previewText } from '../utils';

const FILTERS = [
  { key: 'all', label: 'الكل' },
  { key: 'unread', label: 'غير المقروءة' },
  { key: 'groups', label: 'المجموعات' },
  { key: 'archived', label: 'المؤرشفة' },
];

export default function Chats() {
  const { conversations, loading, user, updateConversation, deleteConversation } = useChat();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [menuConv, setMenuConv] = useState(null);
  const navigate = useNavigate();

  const list = useMemo(() => {
    let items = conversations.filter((c) => (filter === 'archived' ? c.archived : !c.archived));
    if (filter === 'unread') items = items.filter((c) => c.unread > 0);
    if (filter === 'groups') items = items.filter((c) => c.isGroup);

    const q = query.trim();
    if (q) {
      items = items.filter(
        (c) =>
          c.name.includes(q) ||
          (c.lastMessage?.content || '').includes(q) ||
          c.members.some((m) => m.name.includes(q))
      );
    }
    return items;
  }, [conversations, filter, query]);

  const unreadCount = conversations.filter((c) => !c.archived && c.unread > 0).length;

  const toggle = async (key) => {
    if (!menuConv) return;
    const patch = { [key]: !menuConv[key] };
    await updateConversation(menuConv.id, patch);
    setMenuConv(null);
  };

  const remove = async () => {
    if (!menuConv) return;
    if (!window.confirm(`حذف محادثة «${menuConv.name}» نهائياً؟`)) return;
    await deleteConversation(menuConv.id);
    setMenuConv(null);
  };

  return (
    <div className="min-h-[100dvh] pb-24 bg-[#f0f2f5] dark:bg-[#0b141a]">
      <header className="sticky top-0 z-30 bg-gradient-to-l from-[#075E54] to-[#128C7E] dark:from-wa-panel2 dark:to-wa-panel2 text-white shadow-md">
        <div className="px-4 pt-4 pb-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <img src="/icons/icon-192.png" alt="" className="w-8 h-8 rounded-lg" />
              <h1 className="text-xl font-bold">تواصل شات</h1>
              {unreadCount > 0 && (
                <span className="text-[11px] bg-white/20 px-2 py-0.5 rounded-full">{unreadCount} جديد</span>
              )}
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={() => navigate('/new-chat')}
                className="p-2 rounded-full hover:bg-white/10 transition-colors"
                aria-label="محادثة جديدة"
              >
                <MessageSquarePlus className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="relative mt-3">
            <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/60" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ابحث في المحادثات"
              className="w-full bg-white/15 rounded-full pr-9 pl-4 py-2 text-sm text-white placeholder-white/60 outline-none focus:bg-white/20 transition-colors"
            />
          </div>

          <div className="flex gap-2 mt-3 overflow-x-auto no-scrollbar">
            {FILTERS.map((f) => (
              <button
                key={f.key}
                onClick={() => setFilter(f.key)}
                className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                  filter === f.key ? 'bg-white text-[#075E54]' : 'bg-white/15 text-white/85 hover:bg-white/25'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      <InstallBanner />

      {loading && (
        <div className="divide-y divide-black/5 dark:divide-white/5">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="flex items-center gap-3 px-4 py-3 animate-pulse">
              <div className="w-12 h-12 rounded-full bg-slate-200 dark:bg-wa-panel2" />
              <div className="flex-1">
                <div className="h-3.5 w-32 bg-slate-200 dark:bg-wa-panel2 rounded mb-2" />
                <div className="h-3 w-48 bg-slate-200 dark:bg-wa-panel2 rounded" />
              </div>
            </div>
          ))}
        </div>
      )}

      {!loading && list.length === 0 && (
        <div className="flex flex-col items-center justify-center py-24 px-8 text-center">
          <div className="w-16 h-16 rounded-full bg-[#e7f5ea] dark:bg-wa-panel2 flex items-center justify-center mb-4">
            {filter === 'archived' ? (
              <Archive className="w-7 h-7 text-[#128C7E] dark:text-wa-green" />
            ) : (
              <MessageSquarePlus className="w-7 h-7 text-[#128C7E] dark:text-wa-green" />
            )}
          </div>
          <p className="font-semibold text-slate-700 dark:text-wa-ink">
            {query ? 'لا توجد نتائج مطابقة' : filter === 'archived' ? 'لا توجد محادثات مؤرشفة' : 'لا توجد محادثات بعد'}
          </p>
          <p className="text-sm text-slate-400 mt-1">
            {query ? 'جرّب كلمة بحث أخرى' : 'ابدأ محادثة جديدة مع أصدقائك'}
          </p>
          {!query && filter !== 'archived' && (
            <button
              onClick={() => navigate('/new-chat')}
              className="mt-5 bg-[#128C7E] text-white text-sm font-semibold px-5 py-2.5 rounded-full"
            >
              محادثة جديدة
            </button>
          )}
        </div>
      )}

      {!loading && list.length > 0 && (
        <div className="bg-white dark:bg-wa-panel divide-y divide-black/5 dark:divide-white/5">
          {list.map((conversation) => {
            const last = conversation.lastMessage;
            const mine = last?.sender?.id === user?.id;
            const online = !conversation.isGroup && isOnline(conversation.other?.lastSeen);

            return (
              <div
                key={conversation.id}
                role="button"
                tabIndex={0}
                onClick={() => navigate(`/chat/${conversation.id}`)}
                onKeyDown={(e) => e.key === 'Enter' && navigate(`/chat/${conversation.id}`)}
                className="w-full flex items-center gap-3 px-4 py-3 text-right hover:bg-[#f5f6f6] dark:hover:bg-wa-panel2/60 transition-colors cursor-pointer"
              >
                <Avatar
                  name={conversation.name}
                  emoji={conversation.isGroup ? conversation.avatar : undefined}
                  online={online}
                  size="md"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[15px] text-slate-900 dark:text-wa-ink truncate">
                      {conversation.name}
                    </span>
                    <span
                      className={`text-[11px] shrink-0 ${
                        conversation.unread > 0 ? 'text-wa-green font-bold' : 'text-slate-400'
                      }`}
                    >
                      {formatChatTime(conversation.updatedAt)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 mt-0.5">
                    <span className="flex items-center gap-1 text-[13px] text-slate-500 dark:text-slate-400 min-w-0">
                      {mine && <CheckCheck className="w-4 h-4 text-sky-500 shrink-0" />}
                      {conversation.isGroup && last && (
                        <span className="shrink-0 text-slate-400">
                          {last.sender?.name?.split(' ')[0]}:
                        </span>
                      )}
                      <span className="truncate">{previewText(last)}</span>
                    </span>
                    <span className="flex items-center gap-1.5 shrink-0">
                      {conversation.pinned && <Pin className="w-3.5 h-3.5 text-slate-400" />}
                      {conversation.muted && <BellOff className="w-3.5 h-3.5 text-slate-400" />}
                      {conversation.unread > 0 && (
                        <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-wa-green text-white text-[11px] font-bold flex items-center justify-center">
                          {conversation.unread}
                        </span>
                      )}
                      <span
                        role="button"
                        tabIndex={0}
                        onClick={(e) => {
                          e.stopPropagation();
                          setMenuConv(conversation);
                        }}
                        onKeyDown={(e) => e.stopPropagation()}
                        className="p-1 -mr-1 text-slate-300 dark:text-slate-600 hover:text-slate-500"
                        aria-label="خيارات المحادثة"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </span>
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="fixed inset-x-0 bottom-20 z-30 pointer-events-none">
        <div className="mx-auto max-w-[480px] px-4 flex justify-end">
          <button
            onClick={() => navigate('/new-chat')}
            className="pointer-events-auto w-14 h-14 rounded-2xl bg-wa-green text-white shadow-lg shadow-emerald-600/30 flex items-center justify-center active:scale-95 transition-transform"
            aria-label="محادثة جديدة"
          >
            <MessageSquarePlus className="w-6 h-6" />
          </button>
        </div>
      </div>

      <Sheet open={!!menuConv} onClose={() => setMenuConv(null)} title={menuConv?.name}>
        {menuConv && (
          <div className="space-y-1">
            <button
              onClick={() => toggle('pinned')}
              className="w-full flex items-center gap-3 px-3 py-3 rounded-xl hover:bg-black/5 dark:hover:bg-white/5 text-slate-700 dark:text-wa-ink"
            >
              {menuConv.pinned ? <PinOff className="w-5 h-5" /> : <Pin className="w-5 h-5" />}
              <span className="text-sm font-medium">{menuConv.pinned ? 'إلغاء التثبيت' : 'تثبيت المحادثة'}</span>
            </button>
            <button
              onClick={() => toggle('muted')}
              className="w-full flex items-center gap-3 px-3 py-3 rounded-xl hover:bg-black/5 dark:hover:bg-white/5 text-slate-700 dark:text-wa-ink"
            >
              {menuConv.muted ? <Bell className="w-5 h-5" /> : <BellOff className="w-5 h-5" />}
              <span className="text-sm font-medium">{menuConv.muted ? 'إلغاء كتم الإشعارات' : 'كتم الإشعارات'}</span>
            </button>
            <button
              onClick={() => toggle('archived')}
              className="w-full flex items-center gap-3 px-3 py-3 rounded-xl hover:bg-black/5 dark:hover:bg-white/5 text-slate-700 dark:text-wa-ink"
            >
              <Archive className="w-5 h-5" />
              <span className="text-sm font-medium">
                {menuConv.archived ? 'استعادة من الأرشيف' : 'أرشفة المحادثة'}
              </span>
            </button>
            {menuConv.isGroup && (
              <button
                onClick={() => {
                  navigate(`/chat/${menuConv.id}`);
                  setMenuConv(null);
                }}
                className="w-full flex items-center gap-3 px-3 py-3 rounded-xl hover:bg-black/5 dark:hover:bg-white/5 text-slate-700 dark:text-wa-ink"
              >
                <Users className="w-5 h-5" />
                <span className="text-sm font-medium">فتح المجموعة</span>
              </button>
            )}
            <button
              onClick={remove}
              className="w-full flex items-center gap-3 px-3 py-3 rounded-xl hover:bg-rose-50 dark:hover:bg-rose-500/10 text-rose-500"
            >
              <Trash2 className="w-5 h-5" />
              <span className="text-sm font-medium">حذف المحادثة</span>
            </button>
          </div>
        )}
      </Sheet>
    </div>
  );
}
