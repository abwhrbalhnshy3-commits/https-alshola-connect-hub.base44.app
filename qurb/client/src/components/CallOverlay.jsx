import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Phone, PhoneOff, Video, VideoOff } from 'lucide-react';
import Avatar from './Avatar';

const two = (value) => String(value).padStart(2, '0');
const clock = (seconds) => `${two(Math.floor(seconds / 60))}:${two(seconds % 60)}`;

const STATUS_TEXT = {
  calling: 'جارٍ الاتصال...',
  incoming: '',
  connecting: 'جارٍ الربط...',
  active: 'متصل الآن',
};

export default function CallOverlay({
  call,
  localStream,
  remoteStream,
  muted,
  cameraOn,
  notice,
  me,
  onAccept,
  onReject,
  onHangup,
  onToggleMic,
  onToggleCamera,
}) {
  const remoteRef = useRef(null);
  const localRef = useRef(null);
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    if (remoteRef.current) remoteRef.current.srcObject = remoteStream || null;
  }, [remoteStream]);

  useEffect(() => {
    if (localRef.current) localRef.current.srcObject = localStream || null;
  }, [localStream]);

  useEffect(() => {
    setSeconds(0);
    if (!call || call.status !== 'active') return undefined;
    const timer = setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => clearInterval(timer);
  }, [call?.status, call?.callId]);

  if (!call && !notice) return null;

  const isVideo = call?.kind === 'video';
  const incoming = call?.status === 'incoming';
  const peer = call?.peer;

  const subtitle = incoming
    ? isVideo
      ? 'مكالمة فيديو واردة'
      : 'مكالمة صوتية واردة'
    : call?.status === 'active'
      ? clock(seconds)
      : STATUS_TEXT[call?.status] || '';

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-gradient-to-b from-ink-950 via-ink-900 to-black text-slate-100">
      {isVideo && !incoming && (
        <video ref={remoteRef} autoPlay playsInline className="absolute inset-0 h-full w-full object-cover opacity-90" />
      )}
      {isVideo && !incoming && <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/50" />}

      <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-6 text-center">
        {!isVideo && (
          <div className="relative mb-5">
            <span className="absolute -inset-4 animate-ping rounded-full bg-qurb/20" />
            <Avatar user={peer} size={108} />
          </div>
        )}
        <p className="text-2xl font-extrabold">{peer?.name || 'مكالمة'}</p>
        <p className={`mt-1.5 text-sm ${call?.status === 'active' ? 'font-bold text-emerald-300' : 'text-slate-400'}`}>
          {subtitle}
        </p>
        {isVideo && !incoming && remoteStream && (
          <p className="mt-1 text-[11px] text-slate-500">مكالمة فيديو</p>
        )}
      </div>

      {isVideo && !incoming && localStream && (
        <video
          ref={localRef}
          autoPlay
          playsInline
          muted
          className="absolute left-3 top-4 z-20 h-36 w-28 rounded-2xl border border-white/15 object-cover shadow-lg"
        />
      )}

      {notice && (
        <p className="relative z-10 mx-6 mb-2 rounded-2xl bg-white/10 px-4 py-2 text-center text-[13px] font-bold text-slate-100">
          {notice}
        </p>
      )}

      <div className="relative z-10 safe-bottom flex items-center justify-center gap-4 px-6 pb-10">
        {incoming ? (
          <>
            <button
              type="button"
              onClick={onReject}
              aria-label="رفض المكالمة"
              className="grid h-16 w-16 place-items-center rounded-full bg-rose-500 text-white shadow-lg transition active:scale-95"
            >
              <PhoneOff size={26} />
            </button>
            <button
              type="button"
              onClick={onAccept}
              aria-label="قبول المكالمة"
              className="grid h-16 w-16 place-items-center rounded-full bg-emerald-500 text-ink-950 shadow-lg transition active:scale-95"
            >
              {isVideo ? <Video size={26} /> : <Phone size={26} />}
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={onToggleMic}
              aria-label={muted ? 'تشغيل الميكروفون' : 'كتم الميكروفون'}
              className={`grid h-14 w-14 place-items-center rounded-full transition active:scale-95 ${
                muted ? 'bg-white text-ink-950' : 'bg-white/10 text-slate-100'
              }`}
            >
              {muted ? <MicOff size={22} /> : <Mic size={22} />}
            </button>

            {isVideo && (
              <button
                type="button"
                onClick={onToggleCamera}
                aria-label={cameraOn ? 'إيقاف الكاميرا' : 'تشغيل الكاميرا'}
                className={`grid h-14 w-14 place-items-center rounded-full transition active:scale-95 ${
                  cameraOn ? 'bg-white/10 text-slate-100' : 'bg-white text-ink-950'
                }`}
              >
                {cameraOn ? <Video size={22} /> : <VideoOff size={22} />}
              </button>
            )}

            <button
              type="button"
              onClick={() => onHangup()}
              aria-label="إنهاء المكالمة"
              className="grid h-16 w-16 place-items-center rounded-full bg-rose-500 text-white shadow-lg transition active:scale-95"
            >
              <PhoneOff size={26} />
            </button>
          </>
        )}
      </div>

      {me && <span className="sr-only">{me.name}</span>}
    </div>
  );
}
