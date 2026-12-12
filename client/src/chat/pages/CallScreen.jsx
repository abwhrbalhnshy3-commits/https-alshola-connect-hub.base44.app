import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Mic, MicOff, PhoneOff, Video, VideoOff, Volume2, VolumeX } from 'lucide-react';
import api, { apiErrorMessage } from '../../api';
import { useChat } from '../ChatContext';
import Avatar from '../components/Avatar';
import { formatDuration } from '../utils';
import { createPeerConnection, getCallMedia, isWebRtcSupported, stopStream } from '../webrtc';

const POLL_MS = 1000;

export default function CallScreen() {
  const { userId } = useParams();
  const [searchParams] = useSearchParams();
  const type = searchParams.get('type') === 'video' ? 'video' : 'voice';
  const isCallee = searchParams.get('incoming') === '1';
  const navigate = useNavigate();
  const { contacts, refreshCalls } = useChat();

  const [peer, setPeer] = useState(
    () => contacts.find((contact) => contact.id === Number(userId)) || null
  );
  const [phase, setPhase] = useState(isCallee ? 'connecting' : 'calling');
  const [seconds, setSeconds] = useState(0);
  const [muted, setMuted] = useState(false);
  const [speaker, setSpeaker] = useState(true);
  const [videoOn, setVideoOn] = useState(type === 'video');
  const [notice, setNotice] = useState('');
  const [remoteReady, setRemoteReady] = useState(false);

  const callIdRef = useRef(Number(searchParams.get('callId')) || null);
  const pcRef = useRef(null);
  const streamRef = useRef(null);
  const sinceRef = useRef(0);
  const phaseRef = useRef(phase);
  const finishedRef = useRef(false);
  const queuedIceRef = useRef([]);
  // إشارات وصلت قبل تجهيز الاتصال (انتظار إذن الميكروفون مثلاً) تُنفّذ بعد جاهزيته.
  const pendingSignalsRef = useRef([]);
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const remoteAudioRef = useRef(null);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  const sendSignal = useCallback(async (kind, payload) => {
    const id = callIdRef.current;
    if (!id) return;
    try {
      await api.post(`/calls/${id}/signal`, { kind, payload: JSON.stringify(payload) });
    } catch {
      /* إشارة لم تُرسل — تُعاد المحاولة مع المرشحات التالية */
    }
  }, []);

  const flushIce = useCallback(async () => {
    const pc = pcRef.current;
    if (!pc?.remoteDescription) return;
    const queued = queuedIceRef.current;
    queuedIceRef.current = [];
    for (const candidate of queued) {
      try {
        await pc.addIceCandidate(candidate);
      } catch {
        /* مرشح قديم */
      }
    }
  }, []);

  const finishLocal = useCallback(
    (message) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      setNotice(message);
      setPhase('ended');
      stopStream(streamRef.current);
      streamRef.current = null;
      try {
        pcRef.current?.close();
      } catch {
        /* ignore */
      }
      pcRef.current = null;
      refreshCalls();
      setTimeout(() => navigate('/calls', { replace: true }), 1600);
    },
    [navigate, refreshCalls]
  );

  const handleSignal = useCallback(
    async (signal) => {
      if (signal.kind === 'end') {
        finishLocal('انتهت المكالمة');
        return;
      }

      const pc = pcRef.current;
      if (!pc) {
        pendingSignalsRef.current.push(signal);
        return;
      }

      try {
        if (signal.kind === 'offer') {
          await pc.setRemoteDescription(new RTCSessionDescription(JSON.parse(signal.payload)));
          await flushIce();
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          await sendSignal('answer', answer);
          setPhase('connecting');
        } else if (signal.kind === 'answer') {
          if (pc.signalingState === 'have-local-offer') {
            await pc.setRemoteDescription(new RTCSessionDescription(JSON.parse(signal.payload)));
            await flushIce();
            setPhase('connecting');
          }
        } else if (signal.kind === 'ice') {
          const candidate = JSON.parse(signal.payload);
          if (pc.remoteDescription) await pc.addIceCandidate(candidate);
          else queuedIceRef.current.push(candidate);
        }
      } catch {
        /* إشارة تالفة أو حالة اتصال تغيّرت */
      }
    },
    [finishLocal, flushIce, sendSignal]
  );

  const hangUp = useCallback(async () => {
    const id = callIdRef.current;
    if (id) {
      try {
        await api.post(`/calls/${id}/end`, { duration: seconds });
      } catch {
        /* ignore */
      }
    }
    finishLocal('انتهت المكالمة');
  }, [finishLocal, seconds]);

  // إعداد الوسائط واتصال WebRTC عند فتح شاشة المكالمة.
  useEffect(() => {
    let cancelled = false;

    const attachHandlers = (pc) => {
      pc.onicecandidate = (event) => {
        if (event.candidate) sendSignal('ice', event.candidate);
      };
      pc.ontrack = (event) => {
        const [stream] = event.streams;
        if (!stream) return;
        if (remoteVideoRef.current) remoteVideoRef.current.srcObject = stream;
        if (remoteAudioRef.current) remoteAudioRef.current.srcObject = stream;
        setRemoteReady(true);
      };
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'connected') {
          setPhase('connected');
        } else if (pc.connectionState === 'failed') {
          finishLocal('تعذر إتمام الاتصال — تحقق من الشبكة');
        }
      };
    };

    const bootstrap = async () => {
      if (!isWebRtcSupported()) {
        setNotice('جهازك لا يدعم المكالمات الصوتية والفيديو');
        setPhase('ended');
        return;
      }

      try {
        if (!callIdRef.current) {
          const res = await api.post('/calls', { calleeId: Number(userId), type });
          callIdRef.current = res.data.call.id;
          setPeer(res.data.call.user);
        } else {
          const res = await api.get(`/calls/${callIdRef.current}`);
          if (res.data?.call?.user) setPeer(res.data.call.user);
        }
      } catch (err) {
        setNotice(apiErrorMessage(err, 'تعذر بدء المكالمة — تحقق من الاتصال بالخادم'));
        setPhase('ended');
        return;
      }

      let stream;
      try {
        stream = await getCallMedia(type);
      } catch {
        setNotice(
          type === 'video'
            ? 'لم نتمكن من الوصول إلى الكاميرا والميكروفون — اسمح بالوصول من إعدادات الجهاز'
            : 'لم نتمكن من الوصول إلى الميكروفون — اسمح بالوصول من إعدادات الجهاز'
        );
        setPhase('ended');
        try {
          await api.post(`/calls/${callIdRef.current}/end`, {});
        } catch {
          /* ignore */
        }
        refreshCalls();
        return;
      }

      if (cancelled) {
        stopStream(stream);
        return;
      }

      streamRef.current = stream;
      if (localVideoRef.current) localVideoRef.current.srcObject = stream;

      const pc = createPeerConnection();
      pcRef.current = pc;
      attachHandlers(pc);
      stream.getTracks().forEach((track) => pc.addTrack(track, stream));

      const flushPendingSignals = async () => {
        const queued = pendingSignalsRef.current;
        pendingSignalsRef.current = [];
        for (const signal of queued) {
          if (finishedRef.current) return;
          await handleSignal(signal);
        }
      };

      if (isCallee) {
        try {
          await api.post(`/calls/${callIdRef.current}/answer`);
        } catch {
          /* قد يكون المستلم قبل بالفعل */
        }
        setPhase('connecting');
        await flushPendingSignals();
      } else {
        try {
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          await sendSignal('offer', offer);
          await flushPendingSignals();
        } catch {
          finishLocal('تعذر بدء المكالمة');
        }
      }
    };

    bootstrap();

    return () => {
      cancelled = true;
      stopStream(streamRef.current);
      streamRef.current = null;
      try {
        pcRef.current?.close();
      } catch {
        /* ignore */
      }
      pcRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // استطلاع إشارات الطرف الآخر وحالة المكالمة.
  useEffect(() => {
    const timer = setInterval(async () => {
      const id = callIdRef.current;
      if (!id || finishedRef.current) return;
      try {
        const res = await api.get(`/calls/${id}`, { params: { since: sinceRef.current } });
        const { call, signals } = res.data;
        if (call?.user) setPeer(call.user);
        for (const signal of signals) {
          sinceRef.current = Math.max(sinceRef.current, signal.id);
          await handleSignal(signal);
        }
        if (finishedRef.current) return;
        if (call.status === 'rejected') finishLocal('رفض المستلم المكالمة');
        else if (call.status === 'missed' && phaseRef.current !== 'connected') finishLocal('لا يوجد رد');
      } catch {
        /* نستمر في المحاولة */
      }
    }, POLL_MS);

    return () => clearInterval(timer);
  }, [finishLocal, handleSignal]);

  // مؤقت مدة المكالمة بعد الاتصال.
  useEffect(() => {
    if (phase !== 'connected') return undefined;
    const timer = setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => clearInterval(timer);
  }, [phase]);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    streamRef.current?.getAudioTracks().forEach((track) => {
      track.enabled = !next;
    });
  };

  const toggleVideo = () => {
    const next = !videoOn;
    setVideoOn(next);
    streamRef.current?.getVideoTracks().forEach((track) => {
      track.enabled = next;
    });
  };

  const statusText = (() => {
    if (notice) return notice;
    if (phase === 'connected') return `متصل • ${formatDuration(seconds)}`;
    if (phase === 'connecting') return 'جارٍ الاتصال...';
    if (isCallee) return 'جارٍ الاتصال...';
    return 'جارٍ الرنين...';
  })();

  const showRemoteVideo = type === 'video' && remoteReady;

  return (
    <div className="fixed inset-0 z-[90] mx-auto max-w-[480px] text-white flex flex-col overflow-hidden bg-gradient-to-b from-[#0d4f47] via-[#075E54] to-[#032420]">
      <audio ref={remoteAudioRef} autoPlay playsInline className="hidden" />

      <div className="pt-10 text-center">
        <p className="text-xs font-medium text-white/60 tracking-wide">
          {type === 'video' ? 'مكالمة فيديو' : 'مكالمة صوتية'} • تواصل شات
        </p>
      </div>

      <video
        ref={remoteVideoRef}
        autoPlay
        playsInline
        className={
          showRemoteVideo
            ? 'absolute inset-0 w-full h-full object-cover bg-black'
            : 'absolute w-px h-px opacity-0 pointer-events-none'
        }
      />
      {showRemoteVideo && (
        <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-transparent to-black/60 pointer-events-none" />
      )}

      <div className="relative flex-1 flex flex-col items-center justify-center gap-4 px-6">
        {!showRemoteVideo && (
          <>
            <div className="relative mb-2">
              <span className="absolute inset-0 rounded-full border-2 border-white/30 pulse-ring" />
              <span className="absolute inset-0 rounded-full border border-white/15" />
              <Avatar name={peer?.name} size="xl" />
            </div>
            <h2 className="text-2xl font-bold text-center">{peer?.name || 'مستخدم'}</h2>
          </>
        )}

        <p
          className={`text-sm text-center px-6 ${
            notice ? 'text-amber-200 font-semibold' : 'text-white/70'
          }`}
        >
          {statusText}
        </p>

        {type === 'video' && (
          <div className="absolute bottom-4 left-4 w-28 h-36 rounded-2xl overflow-hidden border border-white/20 bg-black/60 shadow-lg">
            <video
              ref={localVideoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover scale-x-[-1]"
            />
            {!videoOn && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/70">
                <VideoOff className="w-6 h-6 text-white/60" />
              </div>
            )}
          </div>
        )}

        {type === 'voice' && <video ref={localVideoRef} autoPlay playsInline muted className="hidden" />}
      </div>

      <div className="relative px-8 pb-12">
        <div className="flex items-center justify-center gap-5 mb-8">
          <button
            onClick={toggleMute}
            className={`w-12 h-12 rounded-full flex items-center justify-center ${
              muted ? 'bg-white text-[#075E54]' : 'bg-white/15 text-white'
            }`}
            aria-label={muted ? 'إلغاء كتم الميكروفون' : 'كتم الميكروفون'}
          >
            {muted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
          </button>
          <button
            onClick={() => setSpeaker((value) => !value)}
            className={`w-12 h-12 rounded-full flex items-center justify-center ${
              speaker ? 'bg-white text-[#075E54]' : 'bg-white/15 text-white'
            }`}
            aria-label={speaker ? 'إيقاف مكبر الصوت' : 'مكبر الصوت'}
          >
            {speaker ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
          </button>
          {type === 'video' && (
            <button
              onClick={toggleVideo}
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
            onClick={hangUp}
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
