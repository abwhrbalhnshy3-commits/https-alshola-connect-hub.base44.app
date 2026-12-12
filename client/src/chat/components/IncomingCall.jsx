import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Phone, PhoneOff, Video } from 'lucide-react';
import api from '../../api';
import { useChat } from '../ChatContext';
import Avatar from './Avatar';

// شاشة المكالمة الواردة: تظهر فوق أي صفحة داخل التطبيق.
export default function IncomingCall() {
  const { incomingCall, clearIncomingCall, prefs } = useChat();
  const navigate = useNavigate();
  const location = useLocation();

  const active = Boolean(incomingCall) && !location.pathname.startsWith('/call/');

  useEffect(() => {
    if (!active) return undefined;
    if (prefs?.notifications?.vibration === false) return undefined;
    navigator.vibrate?.([600, 300, 600, 300, 600]);
    const timer = setInterval(() => navigator.vibrate?.([600, 300, 600, 300, 600]), 3200);
    return () => clearInterval(timer);
  }, [active, prefs]);

  if (!active) return null;

  const accept = () => {
    const call = incomingCall;
    clearIncomingCall();
    navigate(`/call/${call.user.id}?type=${call.type}&callId=${call.id}&incoming=1`);
  };

  const reject = async () => {
    const call = incomingCall;
    clearIncomingCall();
    navigator.vibrate?.(0);
    try {
      await api.post(`/calls/${call.id}/reject`);
    } catch {
      /* ignore */
    }
  };

  return (
    <div className="fixed inset-0 z-[95] flex justify-center bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-[480px] h-full flex flex-col items-center justify-between bg-gradient-to-b from-[#0d4f47] via-[#075E54] to-[#032420] text-white px-6 py-14">
        <div className="text-center space-y-2">
          <p className="text-xs font-medium text-white/60 tracking-wide">
            {incomingCall.type === 'video' ? 'مكالمة فيديو واردة' : 'مكالمة صوتية واردة'} • تواصل شات
          </p>
          <div className="relative mt-10 mb-2 w-28 h-28 mx-auto">
            <span className="absolute inset-0 rounded-full border-2 border-white/30 pulse-ring" />
            <Avatar name={incomingCall.user?.name} size="xl" />
          </div>
          <h2 className="text-2xl font-bold">{incomingCall.user?.name}</h2>
          <p className="text-sm text-white/60">يرنّ الآن...</p>
        </div>

        <div className="flex items-center justify-center gap-14 w-full">
          <div className="flex flex-col items-center gap-2">
            <button
              onClick={reject}
              className="w-16 h-16 rounded-full bg-rose-500 text-white flex items-center justify-center shadow-lg shadow-rose-900/40 active:scale-95 transition-transform"
              aria-label="رفض المكالمة"
            >
              <PhoneOff className="w-7 h-7" />
            </button>
            <span className="text-[11px] text-white/60">رفض</span>
          </div>
          <div className="flex flex-col items-center gap-2">
            <button
              onClick={accept}
              className="w-16 h-16 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-lg shadow-emerald-900/40 active:scale-95 transition-transform"
              aria-label="الرد على المكالمة"
            >
              {incomingCall.type === 'video' ? <Video className="w-7 h-7" /> : <Phone className="w-7 h-7" />}
            </button>
            <span className="text-[11px] text-white/60">رد</span>
          </div>
        </div>
      </div>
    </div>
  );
}
