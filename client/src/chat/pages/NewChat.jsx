import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Check, Search, Smartphone, Users } from 'lucide-react';
import { useChat } from '../ChatContext';
import Avatar from '../components/Avatar';
import { isOnline } from '../utils';

export default function NewChat() {
  const { contacts, createDirect, createGroup } = useChat();
  const navigate = useNavigate();
  const [mode, setMode] = useState('direct');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState([]);
  const [groupName, setGroupName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const list = useMemo(() => {
    const q = query.trim();
    if (!q) return contacts;
    return contacts.filter((c) => c.name.includes(q) || c.username.includes(q));
  }, [contacts, query]);

  const openChat = async (contactId) => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const conversation = await createDirect(contactId);
      navigate(`/chat/${conversation.id}`);
    } catch {
      setError('تعذر بدء المحادثة، حاول مرة أخرى');
    } finally {
      setBusy(false);
    }
  };

  const toggleSelected = (id) => {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const submitGroup = async () => {
    if (!groupName.trim() || selected.length === 0 || busy) return;
    setBusy(true);
    setError('');
    try {
      const conversation = await createGroup(groupName.trim(), selected);
      navigate(`/chat/${conversation.id}`);
    } catch {
      setError('تعذر إنشاء المجموعة، حاول مرة أخرى');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-[#f0f2f5] dark:bg-[#0b141a] pb-6">
      <header className="sticky top-0 z-30 bg-gradient-to-l from-[#075E54] to-[#128C7E] dark:from-wa-panel2 dark:to-wa-panel2 text-white shadow-md">
        <div className="flex items-center gap-3 px-2 h-14">
          <button onClick={() => navigate(-1)} className="p-2 rounded-full hover:bg-white/10" aria-label="رجوع">
            <ArrowRight className="w-5 h-5" />
          </button>
          <h1 className="font-bold text-lg">محادثة جديدة</h1>
          <button
            onClick={() => navigate('/sync-contacts')}
            className="mr-auto flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-xs font-semibold"
          >
            <Smartphone className="w-4 h-4" />
            مزامنة جهات الاتصال
          </button>
        </div>
      </header>

      <div className="p-3">
        <div className="flex gap-2 bg-white dark:bg-wa-panel2 rounded-2xl p-1">
          <button
            onClick={() => setMode('direct')}
            className={`flex-1 py-2 rounded-xl text-sm font-semibold transition-colors ${
              mode === 'direct'
                ? 'bg-[#128C7E] text-white'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            جهات الاتصال
          </button>
          <button
            onClick={() => setMode('group')}
            className={`flex-1 py-2 rounded-xl text-sm font-semibold transition-colors ${
              mode === 'group'
                ? 'bg-[#128C7E] text-white'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            مجموعة جديدة
          </button>
        </div>

        {mode === 'group' && (
          <div className="mt-3 bg-white dark:bg-wa-panel2 rounded-2xl p-3 space-y-2">
            <input
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              placeholder="اسم المجموعة"
              className="w-full bg-black/5 dark:bg-white/5 rounded-xl px-3 py-2.5 text-sm text-slate-800 dark:text-wa-ink placeholder-slate-400 outline-none"
            />
            <p className="text-xs text-slate-400">
              {selected.length > 0 ? `${selected.length} عضو محدد` : 'اختر أعضاء المجموعة من القائمة'}
            </p>
          </div>
        )}

        <div className="relative mt-3">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث بالاسم أو اسم المستخدم"
            className="w-full bg-white dark:bg-wa-panel2 rounded-full pr-9 pl-4 py-2.5 text-sm text-slate-800 dark:text-wa-ink placeholder-slate-400 outline-none shadow-sm"
          />
        </div>

        {error && (
          <p className="mt-3 text-xs text-rose-500 bg-rose-50 dark:bg-rose-500/10 rounded-xl px-3 py-2">{error}</p>
        )}
      </div>

      <div className="bg-white dark:bg-wa-panel divide-y divide-black/5 dark:divide-white/5">
        {list.map((contact) => {
          const isSelected = selected.includes(contact.id);
          return (
            <div
              key={contact.id}
              role="button"
              tabIndex={0}
              onClick={() => (mode === 'group' ? toggleSelected(contact.id) : openChat(contact.id))}
              onKeyDown={(e) =>
                e.key === 'Enter' && (mode === 'group' ? toggleSelected(contact.id) : openChat(contact.id))
              }
              className="w-full flex items-center gap-3 px-4 py-3 text-right hover:bg-[#f5f6f6] dark:hover:bg-wa-panel2/60 transition-colors cursor-pointer"
            >
              <Avatar name={contact.name} size="md" online={isOnline(contact.lastSeen)} />
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-[15px] text-slate-900 dark:text-wa-ink truncate">{contact.name}</p>
                <p className="text-xs text-slate-400 truncate">{contact.about || `@${contact.username}`}</p>
              </div>
              {mode === 'group' ? (
                <span
                  className={`w-6 h-6 rounded-full border-2 flex items-center justify-center ${
                    isSelected
                      ? 'bg-[#128C7E] border-[#128C7E] text-white'
                      : 'border-slate-300 dark:border-slate-600'
                  }`}
                >
                  {isSelected && <Check className="w-3.5 h-3.5" />}
                </span>
              ) : (
                <span className="text-[11px] text-[#128C7E] dark:text-wa-green font-semibold">مراسلة</span>
              )}
            </div>
          );
        })}

        {list.length === 0 && (
          <div className="flex flex-col items-center justify-center py-16 text-center px-8">
            <Users className="w-10 h-10 text-slate-300 mb-3" />
            <p className="text-sm text-slate-400">لا توجد جهات اتصال مطابقة</p>
          </div>
        )}
      </div>

      {mode === 'group' && (
        <div className="sticky bottom-4 px-4 mt-4">
          <button
            onClick={submitGroup}
            disabled={!groupName.trim() || selected.length === 0 || busy}
            className="w-full bg-[#128C7E] disabled:opacity-40 text-white font-bold py-3 rounded-xl shadow-lg"
          >
            {busy ? 'جارٍ الإنشاء...' : 'إنشاء المجموعة'}
          </button>
        </div>
      )}
    </div>
  );
}
