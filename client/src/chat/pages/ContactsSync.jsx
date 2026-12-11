import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Loader2, MessageCircle, Search, Smartphone, UserPlus, Users } from 'lucide-react';
import api from '../../api';
import { useChat } from '../ChatContext';
import { useToast } from '../../context/ToastContext';
import Avatar from '../components/Avatar';
import { SettingsHeader } from '../components/SettingsUI';
import { deviceContactsSupported, readDeviceContacts } from '../deviceContacts';

// مزامنة جهات اتصال الهاتف: نطابق الأرقام مع حسابات تواصل شات ونقترح متابعتها.
export default function ContactsSync() {
  const navigate = useNavigate();
  const { createDirect } = useChat();
  const { toast } = useToast();
  const [manual, setManual] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');
  const supported = deviceContactsSupported();

  const sync = async (phones) => {
    setLoading(true);
    setError('');
    try {
      const res = await api.post('/users/contacts/sync', { phones });
      setResult(res.data);
      if (!res.data.users.length) {
        setError('لم نجد أي جهة من جهاتك مسجّلة في تواصل شات بعد — شارك التطبيق مع أصدقائك');
      }
    } catch (err) {
      setError(err?.response?.data?.error || 'تعذر مزامنة جهات الاتصال، تحقق من الاتصال وحاول مرة أخرى');
    } finally {
      setLoading(false);
    }
  };

  const fromDevice = async () => {
    setLoading(true);
    setError('');
    try {
      const phones = await readDeviceContacts();
      if (!phones.length) {
        setLoading(false);
        setError('لم نجد أرقاماً في جهات اتصال هاتفك');
        return;
      }
      await sync(phones);
    } catch (err) {
      setLoading(false);
      if (err?.code === 'PERMISSION') {
        setError('لم يُسمح بالوصول إلى جهات الاتصال — فعّل الإذن من إعدادات الهاتف ثم حاول مجدداً');
      } else {
        setError('جهازك لا يدعم القراءة المباشرة — ألصق الأرقام في الحقل أدناه');
      }
    }
  };

  const searchManual = () => {
    const phones = manual
      .split(/[\n,،;]+/)
      .map((line) => line.trim())
      .filter(Boolean);
    if (!phones.length) {
      setError('ألصق رقماً واحداً على الأقل');
      return;
    }
    sync(phones);
  };

  const toggleFollow = async (person) => {
    if (busyId) return;
    setBusyId(person.id);
    try {
      const res = await api.post(`/users/${person.id}/follow`);
      const following = res.data.following;
      setResult((prev) =>
        prev
          ? { ...prev, users: prev.users.map((u) => (u.id === person.id ? { ...u, isFollowing: following } : u)) }
          : prev
      );
      toast(following ? `تتابع الآن ${person.name}` : `ألغيت متابعة ${person.name}`, following ? 'success' : 'info');
    } catch (err) {
      toast(err?.response?.data?.error || 'تعذر تنفيذ المتابعة', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const openChat = async (person) => {
    if (busyId) return;
    setBusyId(person.id);
    try {
      const conversation = await createDirect(person.id);
      navigate(`/chat/${conversation.id}`);
    } catch {
      toast('تعذر بدء المحادثة، حاول مرة أخرى', 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="min-h-[100dvh] pb-10 bg-[#f0f2f5] dark:bg-[#0b141a]">
      <SettingsHeader title="مزامنة جهات الاتصال" />

      <div className="px-3 pt-3 space-y-3">
        <div className="bg-white dark:bg-wa-panel2 rounded-2xl shadow-sm p-4">
          <div className="flex items-start gap-3">
            <span className="w-10 h-10 rounded-full bg-[#128C7E]/10 text-[#128C7E] dark:text-wa-green flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <p className="font-semibold text-sm text-slate-800 dark:text-wa-ink">اعثر على أصدقائك</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mt-1">
                نطابق أرقام جهات اتصال هاتفك مع حسابات تواصل شات ونقترح متابعتهم. لا نحفظ دفتر هاتفك على الخادم.
              </p>
            </div>
          </div>

          <button
            onClick={fromDevice}
            disabled={loading || !supported}
            className="mt-3 w-full flex items-center justify-center gap-2 bg-[#128C7E] text-white rounded-xl py-2.5 text-sm font-semibold hover:bg-[#075E54] disabled:opacity-50 transition-colors"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Smartphone className="w-4 h-4" />}
            {loading ? 'جارٍ المزامنة...' : 'مزامنة جهات اتصال هاتفي'}
          </button>
          {!supported && (
            <p className="text-[11px] text-slate-400 mt-2 text-center">
              القراءة المباشرة متاحة داخل تطبيق أندرويد أو متصفح أندرويد — يمكنك إضافة الأرقام يدوياً أدناه.
            </p>
          )}
        </div>

        <div className="bg-white dark:bg-wa-panel2 rounded-2xl shadow-sm p-4">
          <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
            أو أضف أرقاماً يدوياً (رقم في كل سطر)
          </p>
          <textarea
            value={manual}
            onChange={(e) => setManual(e.target.value)}
            rows={3}
            dir="ltr"
            placeholder={'0777333444\n+967700111222'}
            className="w-full bg-slate-50 dark:bg-white/5 rounded-xl px-3 py-2.5 text-sm text-slate-800 dark:text-wa-ink placeholder-slate-400 outline-none resize-none"
          />
          <button
            onClick={searchManual}
            disabled={loading}
            className="mt-2 w-full flex items-center justify-center gap-2 bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-wa-ink rounded-xl py-2.5 text-sm font-semibold disabled:opacity-50"
          >
            <Search className="w-4 h-4" />
            بحث في الأرقام
          </button>
        </div>

        {error && (
          <p className="text-xs text-rose-500 bg-rose-50 dark:bg-rose-500/10 rounded-xl px-3 py-2">{error}</p>
        )}

        {result && result.users.length > 0 && (
          <div className="bg-white dark:bg-wa-panel2 rounded-2xl shadow-sm overflow-hidden">
            <div className="px-4 py-2.5 border-b border-black/5 dark:border-white/5">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                وجدنا {result.matched} من {result.scanned} رقماً في تواصل شات
              </p>
            </div>
            <div className="divide-y divide-black/5 dark:divide-white/5">
              {result.users.map((person) => (
                <div key={person.id} className="flex items-center gap-3 px-4 py-3">
                  <Avatar name={person.name} size="sm" />
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-sm text-slate-800 dark:text-wa-ink truncate">{person.name}</p>
                    <p className="text-xs text-slate-400 truncate" dir="ltr">
                      {person.phone}
                    </p>
                  </div>
                  <button
                    onClick={() => openChat(person)}
                    disabled={busyId === person.id}
                    className="p-2 rounded-full bg-slate-100 dark:bg-white/10 text-[#128C7E] dark:text-wa-green disabled:opacity-50"
                    aria-label={`مراسلة ${person.name}`}
                  >
                    <MessageCircle className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => toggleFollow(person)}
                    disabled={busyId === person.id}
                    className={`flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold disabled:opacity-60 ${
                      person.isFollowing
                        ? 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300'
                        : 'bg-[#25D366]/15 text-[#128C7E] dark:text-wa-green'
                    }`}
                  >
                    {busyId === person.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : person.isFollowing ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <UserPlus className="w-3.5 h-3.5" />
                    )}
                    {person.isFollowing ? 'متابَع' : 'متابعة'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {result && result.users.length === 0 && (
          <div className="text-center py-8 px-6 text-slate-400">
            <Users className="w-9 h-9 mx-auto mb-2 opacity-30" />
            <p className="text-sm">لا أحد من أرقامك في تواصل شات بعد</p>
          </div>
        )}
      </div>
    </div>
  );
}
