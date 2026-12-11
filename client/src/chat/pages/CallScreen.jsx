import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Mic, MicOff, PhoneOff, Video, VideoOff, Volume2, VolumeX } from 'lucide-react';
import api from '../../api';
import { useChat } from '../ChatContext';
import Avatar from '../components/Avatar';
import { formatDuration } from '../utils';

export default function CallScreen() {
  const { userId } = useParams();
  const [searchParams] = useSearchParams();
  const type = searchParams.get('type') === 'video' ? 'video' : 'voice';
  const navigate = useNavigate();
  const { contacts, refreshCalls } = useChat();

  const contact = contacts.find((c) => c.id === Number(userId));
  const [phase, setPhase] = useState('calling');
  const [seconds, setSeconds] = useState(0);
  const [muted, setMuted] = useState(false);
  const [speaker, setSpeaker] = useState(false);
  const [videoOn, setVideoOn] = useState(type === 'video');
  const endedRef = useRef(false);

  useEffect(() => {
    const timer = setTimeout(() => setPhase('connected'), 2400);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (phase !== 'connected') return undefined;
    const timer = setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => clearInterval(timer);
  }, [phase]);

  const endCall = async () => {
    if (endedRef.current) return;
    endedRef.current = true;
    const connected = phase === 'connected';
    try {
      await api.post('/chat/calls', {
        calleeId: Number(userId),
        type,
        status: connected ? 'answered' : 'missed',
        duration: connected ? seconds : 0,
      });
      await refreshCalls();
    } catch {
      /* ignore */
    }
    navigate(-1);
  };

  return (
    <div className="fixed inset-0 z-[90] mx-auto max-w-[480px] text-white flex flex-col overflow-hidden bg-gradient-to-b from-[#0d4f47] via-[#075E54] to-[#032420]">
      <div className="pt-10 text-center">
        <p className="text-xs font-medium text-white/60 tracking-wide">
          {type === 'video' ? 'مكالمة فيديو' : 'مكالمة صوتية'} • تواصل شات
        </p>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center gap-4 px-6">
        <div className="relative mb-2">
          <span className="absolute inset-0 rounded-full border-2 border-white/30 pulse-ring" />
          <span className="absolute inset-0 rounded-full border border-white/15" />
          <Avatar name={contact?.name} size="xl" />
        </div>
        <h2 className="text-2xl font-bold text-center">{contact?.name || 'مستخدم'}</h2>
        <p className="text-sm text-white/70 h-6">
          {phase === 'calling' ? 'جارٍ الاتصال...' : `متصل • ${formatDuration(seconds)}`}
        </p>

        {type === 'video' && (
          <div className="mt-2 w-40 h-52 rounded-2xl overflow-hidden border border-white/15 bg-gradient-to-br from-emerald-900/70 to-slate-900/80 flex flex-col items-center justify-center gap-2">
            {videoOn ? (
              <>
                <Video className="w-7 h-7 text-white/70" />
                <span className="text-[11px] text-white/50">كاميرا الفيديو</span>
              </>
            ) : (
              <>
                <VideoOff className="w-7 h-7 text-white/50" />
                <span className="text-[11px] text-white/40">الفيديو مغلق</span>
              </>
            )}
          </div>
        )}
      </div>

      <div className="px-8 pb-12">
        <div className="flex items-center justify-center gap-5 mb-8">
          <button
            onClick={() => setMuted((v) => !v)}
            className={`w-12 h-12 rounded-full flex items-center justify-center ${
              muted ? 'bg-white text-[#075E54]' : 'bg-white/15 text-white'
            }`}
            aria-label={muted ? 'إلغاء كتم الميكروفون' : 'كتم الميكروفون'}
          >
            {muted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
          </button>
          <button
            onClick={() => setSpeaker((v) => !v)}
            className={`w-12 h-12 rounded-full flex items-center justify-center ${
              speaker ? 'bg-white text-[#075E54]' : 'bg-white/15 text-white'
            }`}
            aria-label={speaker ? 'إيقاف مكبر الصوت' : 'مكبر الصوت'}
          >
            {speaker ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
          </button>
          {type === 'video' && (
            <button
              onClick={() => setVideoOn((v) => !v)}
              className={`w-12 h-12 rounded-full flex items-center justify-center ${
                videoOn ? 'bg-white text-[#075E54]' : 'bg-white/15 text-white'
              }`}
              aria-label={videoOn ? 'إيقاف الكاميرا' : 'تشغيل الكاميرا'}
            >
              {videoOn ? <Video className="w-5 h-5" /> : <VideoOff className="w-5 h-5" />}
            </button>
          )}
        </div>

        <div className="flex flex-col items-center gap-2">
          <button
            onClick={endCall}
            className="w-16 h-16 rounded-full bg-rose-500 text-white flex items-center justify-center shadow-lg shadow-rose-900/40 active:scale-95 transition-transform"
            aria-label="إنهاء المكالمة"
          >
            <PhoneOff className="w-7 h-7" />
          </button>
          <span className="text-[11px] text-white/50">إنهاء المكالمة</span>
        </div>
      </div>
    </div>
  );
}
