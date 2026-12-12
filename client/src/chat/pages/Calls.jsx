import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowDownLeft, ArrowUpRight, Loader2, Phone, PhoneCall, PhoneMissed, UserPlus, Video } from 'lucide-react';
import api, { apiErrorMessage } from '../../api';
import { useToast } from '../../context/ToastContext';
import { useChat } from '../ChatContext';
import Avatar from '../components/Avatar';
import Sheet from '../components/Sheet';
import { formatChatTime, formatDuration } from '../utils';

export default function Calls() {
  const { calls, loading } = useChat();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [starting, setStarting] = useState(false);
  const [callContacts, setCallContacts] = useState([]);
  const [contactsLoading, setContactsLoading] = useState(false);
  const navigate = useNavigate();
  const { toast } = useToast();

  // المكالمات متاحة فقط بين المتابعين المتبادلين، لذا نجلب القائمة من الخادم.
  const openPicker = async () => {
    setPickerOpen(true);
    setContactsLoading(true);
    try {
      const res = await api.get('/calls/contacts');
      setCallContacts(res.data.contacts);
    } catch {
      setCallContacts([]);
    } finally {
      setContactsLoading(false);
    }
  };

  const startCall = async (userId, type) => {
    if (starting) return;
    setStarting(true);
    try {
      const res = await api.post('/calls', { calleeId: userId, type });
      setPickerOpen(false);
      navigate(`/call/${userId}?type=${type}&callId=${res.data.call.id}`);
    } catch (err) {
      toast(apiErrorMessage(err, 'تعذر بدء المكالمة'), 'error');
    } finally {
      setStarting(false);
    }
  };

  return (
    <div className="min-h-[100dvh] pb-24 bg-[#f0f2f5] dark:bg-[#0b141a]">
      <header className="sticky top-0 z-30 bg-gradient-to-l from-[#075E54] to-[#128C7E] dark:from-wa-panel2 dark:to-wa-panel2 text-white shadow-md">
        <div className="px-4 py-4 flex items-center justify-between">
          <h1 className="text-xl font-bold">المكالمات</h1>
          <button
            onClick={openPicker}
            className="p-2 rounded-full hover:bg-white/10"
            aria-label="مكالمة جديدة"
          >
            <PhoneCall className="w-5 h-5" />
          </button>
        </div>
      </header>

      {loading && (
        <div className="divide-y divide-black/5 dark:divide-white/5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="flex items-center gap-3 px-4 py-3 animate-pulse">
              <div className="w-12 h-12 rounded-full bg-slate-200 dark:bg-wa-panel2" />
              <div className="flex-1">
                <div className="h-3.5 w-28 bg-slate-200 dark:bg-wa-panel2 rounded mb-2" />
                <div className="h-3 w-40 bg-slate-200 dark:bg-wa-panel2 rounded" />
              </div>
            </div>
          ))}
        </div>
      )}

      {!loading && calls.length === 0 && (
        <div className="flex flex-col items-center justify-center py-24 px-8 text-center">
          <div className="w-16 h-16 rounded-full bg-[#e7f5ea] dark:bg-wa-panel2 flex items-center justify-center mb-4">
            <Phone className="w-7 h-7 text-[#128C7E] dark:text-wa-green" />
          </div>
          <p className="font-semibold text-slate-700 dark:text-wa-ink">لا توجد مكالمات بعد</p>
          <p className="text-sm text-slate-400 mt-1">ابدأ مكالمة صوتية أو فيديو مع أصدقائك</p>
          <button
            onClick={openPicker}
            className="mt-5 bg-[#128C7E] text-white text-sm font-semibold px-5 py-2.5 rounded-full"
          >
            مكالمة جديدة
          </button>
        </div>
      )}

      {!loading && calls.length > 0 && (
        <div className="bg-white dark:bg-wa-panel divide-y divide-black/5 dark:divide-white/5">
          {calls.map((call) => {
            const missed = ['missed', 'rejected'].includes(call.status) && !call.outgoing;
            const DirectionIcon = call.outgoing ? ArrowUpRight : ArrowDownLeft;
            return (
              <div
                key={call.id}
                className="flex items-center gap-3 px-4 py-3 hover:bg-[#f5f6f6] dark:hover:bg-wa-panel2/60 transition-colors"
              >
                <Avatar name={call.user.name} size="md" />
                <div className="flex-1 min-w-0">
                  <p
                    className={`font-semibold text-[15px] truncate ${
                      missed ? 'text-rose-500' : 'text-slate-900 dark:text-wa-ink'
                    }`}
                  >
                    {call.user.name}
                  </p>
                  <p className="flex items-center gap-1 text-[11px] text-slate-400 mt-0.5">
                    {missed ? (
                      <PhoneMissed className="w-3.5 h-3.5 text-rose-500" />
                    ) : (
                      <DirectionIcon className={`w-3.5 h-3.5 ${call.outgoing ? 'text-emerald-500' : 'text-sky-500'}`} />
                    )}
                    <span>{missed ? 'مكالمة فائتة' : call.outgoing ? 'مكالمة صادرة' : 'مكالمة واردة'}</span>
                    {call.duration > 0 && <span>• {formatDuration(call.duration)}</span>}
                    <span>• {formatChatTime(call.createdAt)}</span>
                  </p>
                </div>
                <button
                  onClick={() => startCall(call.user.id, call.type)}
                  className="w-9 h-9 rounded-full flex items-center justify-center text-[#128C7E] dark:text-wa-green hover:bg-[#e7f5ea] dark:hover:bg-wa-green/10 shrink-0"
                  aria-label={call.type === 'video' ? 'مكالمة فيديو' : 'مكالمة صوتية'}
                >
                  {call.type === 'video' ? <Video className="w-5 h-5" /> : <Phone className="w-5 h-5" />}
                </button>
              </div>
            );
          })}
        </div>
      )}

      <Sheet open={pickerOpen} onClose={() => setPickerOpen(false)} title="مكالمة جديدة">
        {contactsLoading && (
          <div className="flex items-center justify-center py-10 text-slate-400">
            <Loader2 className="w-5 h-5 animate-spin" />
          </div>
        )}

        {!contactsLoading && callContacts.length === 0 && (
          <div className="py-8 px-4 text-center">
            <div className="w-14 h-14 rounded-full bg-[#e7f5ea] dark:bg-wa-green/10 flex items-center justify-center mx-auto mb-3">
              <UserPlus className="w-6 h-6 text-[#128C7E] dark:text-wa-green" />
            </div>
            <p className="text-sm font-semibold text-slate-700 dark:text-wa-ink">
              لا يوجد من يمكن الاتصال به
            </p>
            <p className="text-xs text-slate-400 mt-1 leading-5">
              المكالمات الصوتية والفيديو متاحة فقط بين المستخدمين الذين يتابع كل منهم الآخر.
            </p>
            <button
              onClick={() => {
                setPickerOpen(false);
                navigate('/follow');
              }}
              className="mt-4 bg-[#128C7E] text-white text-sm font-semibold px-5 py-2.5 rounded-full"
            >
              اختيار من أتابع
            </button>
          </div>
        )}

        {!contactsLoading && callContacts.length > 0 && (
        <div className="space-y-1 max-h-[55vh] overflow-y-auto">
          {callContacts.map((contact) => (
            <div key={contact.id} className="flex items-center gap-3 px-2 py-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/5">
              <Avatar name={contact.name} size="sm" />
              <span className="flex-1 min-w-0">
                <span className="block text-sm font-semibold text-slate-800 dark:text-wa-ink truncate">
                  {contact.name}
                </span>
                <span className="block text-[11px] text-slate-400 truncate">{contact.about || `@${contact.username}`}</span>
              </span>
              <button
                onClick={() => startCall(contact.id, 'voice')}
                className="w-9 h-9 rounded-full bg-[#e7f5ea] dark:bg-wa-green/10 text-[#128C7E] dark:text-wa-green flex items-center justify-center"
                aria-label={`مكالمة صوتية مع ${contact.name}`}
              >
                <Phone className="w-4 h-4" />
              </button>
              <button
                onClick={() => startCall(contact.id, 'video')}
                className="w-9 h-9 rounded-full bg-[#e7f5ea] dark:bg-wa-green/10 text-[#128C7E] dark:text-wa-green flex items-center justify-center"
                aria-label={`مكالمة فيديو مع ${contact.name}`}
              >
                <Video className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
        )}
      </Sheet>
    </div>
  );
}
