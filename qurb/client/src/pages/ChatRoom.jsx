import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  CheckCheck,
  Copy,
  Mic,
  MoreVertical,
  Phone,
  Reply,
  Send,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import Avatar from '../components/Avatar';
import TypingDots from '../components/TypingDots';
import VoiceBubble from '../components/VoiceBubble';
import { useAuth } from '../context/AuthContext';
import { useCall } from '../context/CallContext';
import { api } from '../lib/api';
import { presenceText, timeShort } from '../lib/format';
import { usePresence } from '../lib/presence';

const clock = (seconds) => `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;

export default function ChatRoom() {
  const { id } = useParams();
  const conversationId = Number(id);
  const { token, user, socket } = useAuth();
  const navigate = useNavigate();
  const [conversation, setConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [typing, setTyping] = useState(false);
  const [error, setError] = useState('');
  const [replyTo, setReplyTo] = useState(null);
  const [sheet, setSheet] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const { startCall } = useCall();
  const online = usePresence(socket);
  const onlineIds = new Set(online);
  const bottomRef = useRef(null);
  const typingTimer = useRef(null);
  const lastTypingSent = useRef(0);
  const pressTimer = useRef(null);
  const recorderRef = useRef(null);
  const recordChunks = useRef([]);
  const recordStream = useRef(null);
  const recordTimer = useRef(null);
  const recordDuration = useRef(0);
  const recordCancelled = useRef(false);

  useEffect(() => {
    let alive = true;
    setMessages([]);
    setConversation(null);
    setReplyTo(null);

    api(`/api/conversations/${conversationId}`, { token })
      .then((data) => alive && setConversation(data))
      .catch(() => alive && navigate('/', { replace: true }));

    api(`/api/conversations/${conversationId}/messages`, { token })
      .then((data) => alive && setMessages(data))
      .catch(() => {});

    api(`/api/conversations/${conversationId}/read`, { method: 'POST', token }).catch(() => {});

    return () => {
      alive = false;
    };
  }, [conversationId, token, navigate]);

  useEffect(() => {
    if (!socket) return undefined;
    socket.emit('conversation:join', conversationId);

    const onMessage = (message) => {
      if (message.conversationId !== conversationId) return;
      setMessages((current) => (current.some((item) => item.id === message.id) ? current : [...current, message]));
      if (message.senderId !== user.id) {
        api(`/api/conversations/${conversationId}/read`, { method: 'POST', token }).catch(() => {});
      }
    };

    const onRead = (payload) => {
      if (payload.conversationId !== conversationId) return;
      setMessages((current) =>
        current.map((item) => (item.senderId === user.id && !item.readAt ? { ...item, readAt: payload.readAt } : item))
      );
    };

    const onTyping = (payload) => {
      if (payload.conversationId !== conversationId || payload.userId === user.id) return;
      setTyping(payload.typing);
    };

    const onDeleted = (payload) => {
      if (payload.conversationId !== conversationId) return;
      setMessages((current) => current.filter((item) => item.id !== payload.messageId));
    };

    const onConversationDeleted = (payload) => {
      if (payload.conversationId === conversationId) navigate('/', { replace: true });
    };

    socket.on('message:new', onMessage);
    socket.on('conversation:read', onRead);
    socket.on('typing', onTyping);
    socket.on('message:deleted', onDeleted);
    socket.on('conversation:deleted', onConversationDeleted);

    return () => {
      socket.off('message:new', onMessage);
      socket.off('conversation:read', onRead);
      socket.off('typing', onTyping);
      socket.off('message:deleted', onDeleted);
      socket.off('conversation:deleted', onConversationDeleted);
      socket.emit('typing', { conversationId, typing: false });
    };
  }, [socket, conversationId, user?.id, token, navigate]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, typing]);

  const send = async () => {
    const body = text.trim();
    if (!body) return;

    const replyToId = replyTo?.id || null;
    setText('');
    setReplyTo(null);
    setError('');
    clearTimeout(typingTimer.current);
    socket?.emit('typing', { conversationId, typing: false });

    if (socket?.connected) {
      socket.emit('message:send', { conversationId, body, replyToId }, (response) => {
        if (response?.error) {
          setError(response.error);
          return;
        }
        if (response?.message) {
          setMessages((current) =>
            current.some((item) => item.id === response.message.id) ? current : [...current, response.message]
          );
        }
      });
      return;
    }

    try {
      const message = await api(`/api/conversations/${conversationId}/messages`, {
        method: 'POST',
        body: { body, replyToId },
        token,
      });
      setMessages((current) => (current.some((item) => item.id === message.id) ? current : [...current, message]));
    } catch (problem) {
      setError(problem.message);
    }
  };

  const remove = async (message) => {
    setSheet(null);
    try {
      await api(`/api/conversations/${conversationId}/messages/${message.id}`, { method: 'DELETE', token });
      setMessages((current) => current.filter((item) => item.id !== message.id));
    } catch (problem) {
      setError(problem.message);
    }
  };

  const removeConversation = async () => {
    setMenuOpen(false);
    try {
      await api(`/api/conversations/${conversationId}`, { method: 'DELETE', token });
      navigate('/', { replace: true });
    } catch (problem) {
      setError(problem.message);
    }
  };

  const copy = async (message) => {
    setSheet(null);
    try {
      await navigator.clipboard.writeText(message.body);
    } catch (problem) {
      setError('تعذّر النسخ');
    }
  };

  const onChange = (value) => {
    setText(value);
    if (!socket?.connected) return;

    const now = Date.now();
    if (now - lastTypingSent.current > 1200) {
      lastTypingSent.current = now;
      socket.emit('typing', { conversationId, typing: Boolean(value.trim()) });
    }

    clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => socket.emit('typing', { conversationId, typing: false }), 2200);
  };

  const startPress = (message) => {
    clearTimeout(pressTimer.current);
    pressTimer.current = setTimeout(() => setSheet(message), 450);
  };

  const stopPress = () => clearTimeout(pressTimer.current);

  // ── الرسائل الصوتية ─────────────────────────────────────────────
  const resetRecorder = () => {
    clearInterval(recordTimer.current);
    if (recordStream.current) {
      recordStream.current.getTracks().forEach((track) => track.stop());
      recordStream.current = null;
    }
    recorderRef.current = null;
    recordChunks.current = [];
    setRecording(false);
    setRecordSeconds(0);
  };

  const startRecording = async () => {
    if (recording) return;
    setError('');
    if (typeof MediaRecorder === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setError('التسجيل الصوتي غير مدعوم على هذا الجهاز');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      recordStream.current = stream;
      const types = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'];
      const mime = types.find((type) => MediaRecorder.isTypeSupported?.(type)) || '';
      const recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);

      recordChunks.current = [];
      recordCancelled.current = false;
      recordDuration.current = 0;
      recorder.ondataavailable = (event) => {
        if (event.data.size) recordChunks.current.push(event.data);
      };
      recorder.onstop = () => finishRecording(recorder.mimeType || 'audio/webm');
      recorder.start();

      recorderRef.current = recorder;
      setRecordSeconds(0);
      setRecording(true);
      recordTimer.current = setInterval(() => setRecordSeconds((value) => value + 1), 1000);
    } catch (problem) {
      setError('تعذّر الوصول إلى الميكروفون');
    }
  };

  const stopRecording = (cancel) => {
    recordCancelled.current = Boolean(cancel);
    recordDuration.current = recordSeconds;
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== 'inactive') recorder.stop();
    else resetRecorder();
  };

  const finishRecording = async (mime) => {
    const cancelled = recordCancelled.current;
    const duration = Math.max(1, recordDuration.current || 1);
    const chunks = recordChunks.current;
    resetRecorder();

    if (cancelled || !chunks.length) return;
    const blob = new Blob(chunks, { type: mime.split(';')[0] });
    if (blob.size < 1200) {
      setError('المقطع قصير جداً');
      return;
    }

    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('read'));
        reader.readAsDataURL(blob);
      });
      const media = await api('/api/media', { method: 'POST', body: { dataUrl, duration }, token });
      await sendVoice(media.url, duration);
    } catch (problem) {
      setError(problem.message || 'تعذّر إرسال الرسالة الصوتية');
    }
  };

  const sendVoice = async (mediaUrl, duration) => {
    const replyToId = replyTo?.id || null;
    setReplyTo(null);

    if (socket?.connected) {
      socket.emit('message:send', { conversationId, type: 'voice', mediaUrl, duration, replyToId }, (response) => {
        if (response?.error) {
          setError(response.error);
          return;
        }
        if (response?.message) {
          setMessages((current) =>
            current.some((item) => item.id === response.message.id) ? current : [...current, response.message]
          );
        }
      });
      return;
    }

    try {
      const message = await api(`/api/conversations/${conversationId}/messages`, {
        method: 'POST',
        body: { type: 'voice', mediaUrl, duration, replyToId },
        token,
      });
      setMessages((current) => (current.some((item) => item.id === message.id) ? current : [...current, message]));
    } catch (problem) {
      setError(problem.message);
    }
  };

  useEffect(() => {
    if (recording && recordSeconds >= 120) stopRecording(false);
  }, [recording, recordSeconds]);

  useEffect(
    () => () => {
      clearInterval(recordTimer.current);
      if (recordStream.current) recordStream.current.getTracks().forEach((track) => track.stop());
    },
    []
  );

  const other = conversation?.user;
  const isOnline = other ? onlineIds.has(other.id) : false;

  return (
    <div className="chat-bg flex h-[100dvh] flex-col">
      <header className="flex items-center gap-3 border-b border-white/5 bg-ink-900/85 px-3 py-2.5 backdrop-blur">
        <button
          type="button"
          onClick={() => navigate('/')}
          aria-label="رجوع"
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-slate-300 transition hover:bg-white/5"
        >
          <ArrowRight size={20} />
        </button>
        <Link to={other ? `/user/${other.id}` : '/'} className="flex min-w-0 flex-1 items-center gap-3">
          <Avatar user={other} size={40} online={isOnline} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-bold leading-tight">{other?.name || '...'}</p>
            <p className="mt-0.5 truncate text-[11px] text-slate-500">
              {typing ? <span className="font-bold text-qurb">يكتب الآن...</span> : presenceText(other?.lastSeen, isOnline)}
            </p>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => other && startCall(other, 'audio', conversationId)}
          disabled={!other}
          aria-label="مكالمة صوتية"
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-slate-300 transition hover:bg-white/5 disabled:opacity-40"
        >
          <Phone size={18} />
        </button>
        <button
          type="button"
          onClick={() => other && startCall(other, 'video', conversationId)}
          disabled={!other}
          aria-label="مكالمة فيديو"
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-slate-300 transition hover:bg-white/5 disabled:opacity-40"
        >
          <Video size={19} />
        </button>
        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          aria-label="خيارات المحادثة"
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-slate-300 transition hover:bg-white/5"
        >
          <MoreVertical size={19} />
        </button>
      </header>

      <div className="flex-1 space-y-1.5 overflow-y-auto px-3 py-4">
        <div className="mb-4 text-center">
          <span className="rounded-full bg-white/5 px-3 py-1 text-[10px] text-slate-500">
            بداية المحادثة مع {other?.name || ''}
          </span>
        </div>

        {messages.map((message, index) => {
          const mine = message.senderId === user.id;
          const previous = messages[index - 1];
          const showTime = !previous || new Date(message.createdAt) - new Date(previous.createdAt) > 5 * 60 * 1000;

          return (
            <div key={message.id}>
              {showTime && (
                <p className="my-3 text-center text-[10px] text-slate-600">{timeShort(message.createdAt)}</p>
              )}
              <div className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                <div
                  onPointerDown={() => startPress(message)}
                  onPointerUp={stopPress}
                  onPointerLeave={stopPress}
                  onContextMenu={(event) => {
                    event.preventDefault();
                    setSheet(message);
                  }}
                  className={`max-w-[80%] cursor-pointer select-none ${mine ? 'bubble-out' : 'bubble-in'}`}
                >
                  {message.replyTo && (
                    <div
                      className={`mb-1 rounded-xl border-r-2 px-2 py-1 text-[12px] ${
                        mine ? 'border-ink-950/40 bg-ink-950/10 text-ink-950/80' : 'border-qurb bg-white/5 text-slate-300'
                      }`}
                    >
                      <p className="font-bold">{message.replyTo.senderId === user.id ? 'أنت' : other?.name}</p>
                      <p className="truncate">{message.replyTo.body}</p>
                    </div>
                  )}
                  {message.type === 'voice' && message.mediaUrl ? (
                    <VoiceBubble message={message} mine={mine} />
                  ) : (
                    <p className="whitespace-pre-wrap break-words">{message.body}</p>
                  )}
                  <div className={`mt-1 flex items-center gap-1 ${mine ? 'justify-start text-ink-950/60' : 'justify-end text-slate-500'}`}>
                    <span className="text-[10px]">{timeShort(message.createdAt)}</span>
                    {mine && (message.readAt ? <CheckCheck size={13} /> : <Check size={13} />)}
                  </div>
                </div>
              </div>
            </div>
          );
        })}

        {typing && (
          <div className="flex justify-start">
            <div className="bubble-in px-4 py-3">
              <TypingDots />
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {error && <p className="px-4 pb-1 text-center text-[12px] text-rose-300">{error}</p>}

      <div className="safe-bottom border-t border-white/5 bg-ink-900/95 px-3 pt-2.5 backdrop-blur">
        {replyTo && (
          <div className="mb-2 flex items-center gap-2 rounded-xl border-r-2 border-qurb bg-white/5 px-3 py-2">
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-bold text-qurb">
                {replyTo.senderId === user.id ? 'الرد على رسالتك' : `الرد على ${other?.name}`}
              </p>
              <p className="truncate text-[12px] text-slate-400">{replyTo.body}</p>
            </div>
            <button type="button" onClick={() => setReplyTo(null)} aria-label="إلغاء الرد" className="text-slate-400">
              <X size={16} />
            </button>
          </div>
        )}
        {recording ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => stopRecording(true)}
              aria-label="إلغاء التسجيل"
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-ink-850 text-rose-300 transition active:scale-95"
            >
              <X size={19} />
            </button>
            <div className="flex flex-1 items-center gap-2 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3">
              <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-rose-500" />
              <span className="text-sm font-bold text-rose-300">جارٍ التسجيل...</span>
              <span className="ms-auto text-sm font-bold tabular-nums text-slate-200">{clock(recordSeconds)}</span>
            </div>
            <button
              type="button"
              onClick={() => stopRecording(false)}
              aria-label="إرسال الرسالة الصوتية"
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-gradient-to-l from-emerald-400 to-qurb text-ink-950 shadow-glow transition active:scale-95"
            >
              <Send size={18} className="-scale-x-100" />
            </button>
          </div>
        ) : (
          <div className="flex items-end gap-2">
            <textarea
              value={text}
              onChange={(event) => onChange(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault();
                  send();
                }
              }}
              rows={1}
              placeholder="اكتب رسالة..."
              className="max-h-28 flex-1 resize-none rounded-2xl border border-white/5 bg-ink-850 px-4 py-3 text-[15px] text-slate-100 placeholder:text-slate-500 outline-none focus:border-qurb/60"
            />
            {text.trim() ? (
              <button
                type="button"
                onClick={send}
                aria-label="إرسال"
                className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-gradient-to-l from-emerald-400 to-qurb text-ink-950 shadow-glow transition active:scale-95"
              >
                <Send size={18} className="-scale-x-100" />
              </button>
            ) : (
              <button
                type="button"
                onClick={startRecording}
                aria-label="تسجيل رسالة صوتية"
                className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-white/5 bg-ink-850 text-qurb transition active:scale-95"
              >
                <Mic size={19} />
              </button>
            )}
          </div>
        )}
      </div>

      {menuOpen && (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/60 p-3 backdrop-blur-sm" onClick={() => setMenuOpen(false)}>
          <div className="card w-full max-w-[440px] overflow-hidden" onClick={(event) => event.stopPropagation()}>
            <p className="border-b border-white/5 px-4 py-3 text-[12px] font-bold text-slate-400">
              خيارات المحادثة مع {other?.name || ''}
            </p>
            <Link
              to={other ? `/user/${other.id}` : '/'}
              onClick={() => setMenuOpen(false)}
              className="flex w-full items-center gap-3 px-4 py-3 text-right text-sm font-bold text-slate-200 transition hover:bg-white/5"
            >
              <ArrowRight size={17} className="text-qurb" />
              عرض الملف الشخصي
            </Link>
            <button
              type="button"
              onClick={removeConversation}
              className="flex w-full items-center gap-3 px-4 py-3 text-right text-sm font-bold text-rose-300 transition hover:bg-white/5"
            >
              <Trash2 size={17} />
              حذف المحادثة
            </button>
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              className="w-full border-t border-white/5 px-4 py-3 text-sm font-bold text-slate-400"
            >
              إلغاء
            </button>
          </div>
        </div>
      )}

      {sheet && (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/60 p-3 backdrop-blur-sm" onClick={() => setSheet(null)}>
          <div className="card w-full max-w-[440px] overflow-hidden" onClick={(event) => event.stopPropagation()}>
            <p className="truncate border-b border-white/5 px-4 py-3 text-[12px] text-slate-400">{sheet.body}</p>
            <button
              type="button"
              onClick={() => {
                setReplyTo(sheet);
                setSheet(null);
              }}
              className="flex w-full items-center gap-3 px-4 py-3 text-right text-sm font-bold text-slate-200 transition hover:bg-white/5"
            >
              <Reply size={17} className="text-qurb" />
              رد
            </button>
            <button
              type="button"
              onClick={() => copy(sheet)}
              className="flex w-full items-center gap-3 px-4 py-3 text-right text-sm font-bold text-slate-200 transition hover:bg-white/5"
            >
              <Copy size={17} className="text-qurb" />
              نسخ
            </button>
            {sheet.senderId === user.id && (
              <button
                type="button"
                onClick={() => remove(sheet)}
                className="flex w-full items-center gap-3 px-4 py-3 text-right text-sm font-bold text-rose-300 transition hover:bg-white/5"
              >
                <Trash2 size={17} />
                حذف الرسالة
              </button>
            )}
            <button
              type="button"
              onClick={() => setSheet(null)}
              className="w-full border-t border-white/5 px-4 py-3 text-sm font-bold text-slate-400"
            >
              إلغاء
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
