import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  BellOff,
  CheckCheck,
  Clock,
  Copy,
  CornerUpLeft,
  Mic,
  MoreVertical,
  Paperclip,
  Phone,
  Search,
  Send,
  Smile,
  Trash2,
  User,
  Video,
  X,
} from 'lucide-react';
import api, { apiErrorMessage, isNetworkError } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { getOutbox, queueOutgoing, removeOutgoing } from '../../offline';
import { useChat } from '../ChatContext';
import Avatar from '../components/Avatar';
import Sheet from '../components/Sheet';
import { dayLabel, fileToDataUrl, formatDuration, formatTime, isOnline, lastSeenText } from '../utils';

const EMOJIS = [
  '😀', '😂', '😍', '🥰', '😎', '🤔', '👍', '🙏',
  '❤️', '🔥', '🎉', '😢', '😡', '🤝', '🌹', '☀️',
  '🌙', '🍰', '☕', '✅', '📷', '🎨', '💻', '🌊',
];

function Highlight({ text, query }) {
  if (!query) return text;
  const index = text.toLowerCase().indexOf(query.toLowerCase());
  if (index === -1) return text;
  return (
    <>
      {text.slice(0, index)}
      <mark className="bg-amber-200 dark:bg-amber-400/40 rounded px-0.5 text-inherit">
        {text.slice(index, index + query.length)}
      </mark>
      {text.slice(index + query.length)}
    </>
  );
}

const QUICK_REACTIONS = ['❤️', '👍', '😂', '😮', '😢', '🙏'];

const quoteText = (message) => {
  if (message?.type === 'image') return '📷 صورة';
  if (message?.type === 'audio') return '🎤 رسالة صوتية';
  return message?.content || '';
};

// تجميع التفاعلات المتشابهة لعرضها كشرائح صغيرة.
function summarizeReactions(reactions = []) {
  const counts = new Map();
  reactions.forEach((reaction) => {
    counts.set(reaction.emoji, (counts.get(reaction.emoji) || 0) + 1);
  });
  return [...counts.entries()].map(([emoji, count]) => ({ emoji, count }));
}

export default function ChatRoom() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { conversations, refreshConversations, updateConversation, deleteConversation, prefs } = useChat();
  const { toast } = useToast();

  const [conversation, setConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  // رسائل لم تُرسل بعد بسبب انقطاع الإنترنت (محفوظة على الجهاز).
  const [pending, setPending] = useState([]);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [showEmoji, setShowEmoji] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [actionMessage, setActionMessage] = useState(null);
  const [replyTo, setReplyTo] = useState(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  // تسجيل الرسائل الصوتية
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);
  const recordStreamRef = useRef(null);
  const recordTimerRef = useRef(null);
  const sendOnStopRef = useRef(true);
  const endRef = useRef(null);
  const inputRef = useRef(null);

  // تحديث الرسائل المعلّقة المعروضة من صندوق الصادر المحفوظ محلياً.
  const refreshPending = useCallback(() => {
    setPending(
      getOutbox()
        .filter((item) => item.conversationId === Number(id))
        .map((item) => ({
          id: item.clientId,
          pending: true,
          content: item.payload.content,
          type: item.payload.type || 'text',
          createdAt: item.createdAt,
          sender: { id: user?.id, name: user?.name },
          replyTo: item.replyPreview || null,
        }))
    );
  }, [id, user]);

  // إرسال الرسائل المعلّقة تلقائياً عند عودة الاتصال.
  const flushOutbox = useCallback(async () => {
    const queued = getOutbox().filter((item) => item.conversationId === Number(id));
    if (!queued.length) return;
    for (const item of queued) {
      try {
        await api.post(`/chat/conversations/${id}/messages`, item.payload);
        removeOutgoing(item.clientId);
      } catch (err) {
        if (isNetworkError(err)) break; // ما زال بلا إنترنت — نُبقيها للمحاولة لاحقاً
        removeOutgoing(item.clientId); // رفض الخادم الرسالة
      }
    }
    refreshPending();
  }, [id, refreshPending]);

  const load = useCallback(async () => {
    try {
      if (navigator.onLine) await flushOutbox();
      const res = await api.get(`/chat/conversations/${id}/messages`);
      setConversation(res.data.conversation);
      setMessages(res.data.messages);
    } catch {
      /* keep last known state */
    } finally {
      setLoading(false);
      refreshPending();
    }
  }, [id, flushOutbox, refreshPending]);

  useEffect(() => {
    setLoading(true);
    setMessages([]);
    setPending([]);
    setConversation(null);
    setReplyTo(null);
    setSearchOpen(false);
    setQuery('');
    load();
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') load();
    }, 3000);
    return () => clearInterval(timer);
  }, [load]);

  const lastMessageId = messages[messages.length - 1]?.id;

  useEffect(() => {
    if (!lastMessageId) return;
    api.post(`/chat/conversations/${id}/read`).catch(() => {});
    refreshConversations();
  }, [lastMessageId, id, refreshConversations]);

  useEffect(() => {
    if (query) return;
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [messages.length, loading, query]);

  const chatItem = conversations.find((c) => c.id === Number(id));
  const other = useMemo(
    () => (conversation && !conversation.isGroup ? conversation.members.find((m) => m.id !== user?.id) : null),
    [conversation, user]
  );

  const subtitle = conversation?.isGroup
    ? `${conversation.members.length} أعضاء`
    : other
      ? isOnline(other.lastSeen)
        ? 'متصل الآن'
        : lastSeenText(other.lastSeen)
      : '';

  const q = query.trim();
  const allMessages = useMemo(() => [...messages, ...pending], [messages, pending]);
  const visibleMessages = useMemo(
    () => (q ? allMessages.filter((m) => m.type === 'text' && m.content.toLowerCase().includes(q.toLowerCase())) : allMessages),
    [allMessages, q]
  );

  const sendMessage = async (payload) => {
    try {
      const res = await api.post(`/chat/conversations/${id}/messages`, payload);
      setMessages((prev) => [...prev, res.data.message]);
      refreshConversations();
    } catch (err) {
      if (!isNetworkError(err)) throw err;
      // بلا إنترنت: نحفظ الرسالة على الجهاز وتُرسل تلقائياً عند عودة الاتصال.
      const source = payload.replyToId ? messages.find((m) => m.id === payload.replyToId) : null;
      const replyPreview = source
        ? { id: source.id, type: source.type, content: source.type === 'image' ? '' : source.content, sender: { name: source.sender?.name } }
        : null;
      queueOutgoing({
        clientId: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        conversationId: Number(id),
        payload,
        createdAt: new Date().toISOString(),
        replyPreview,
      });
      refreshPending();
    }
  };

  const handleSend = async () => {
    const content = text.trim();
    if (!content || sending) return;
    const replyToId = replyTo?.id;
    setText('');
    setReplyTo(null);
    setShowEmoji(false);
    setSending(true);
    try {
      await sendMessage({ content, replyToId });
    } catch (err) {
      toast(apiErrorMessage(err, 'تعذر إرسال الرسالة'), 'error');
      setText(content);
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  };

  const handleImage = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setSending(true);
    try {
      const dataUrl = await fileToDataUrl(file);
      await sendMessage({ content: dataUrl, type: 'image', replyToId: replyTo?.id });
      setReplyTo(null);
    } catch (err) {
      toast(apiErrorMessage(err, 'تعذر إرسال الصورة'), 'error');
    } finally {
      setSending(false);
    }
  };

  const finishRecording = (send) => {
    sendOnStopRef.current = send;
    const recorder = recorderRef.current;
    if (!recorder || recorder.state === 'inactive') return;
    recorder.stop();
  };

  const startRecording = async () => {
    if (recording || sending) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      toast('جهازك لا يدعم تسجيل الصوت', 'error');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      recordStreamRef.current = stream;
      const mimeType = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find((candidate) =>
        MediaRecorder.isTypeSupported?.(candidate)
      );
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data?.size) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        recordStreamRef.current = null;
        clearInterval(recordTimerRef.current);
        setRecording(false);
        setRecordSeconds(0);
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        chunksRef.current = [];
        if (!sendOnStopRef.current || blob.size < 600) return;
        const reader = new FileReader();
        reader.onload = async () => {
          setSending(true);
          try {
            await sendMessage({ content: reader.result, type: 'audio', replyToId: replyTo?.id });
            setReplyTo(null);
          } catch (err) {
            toast(apiErrorMessage(err, 'تعذر إرسال الرسالة الصوتية'), 'error');
          } finally {
            setSending(false);
          }
        };
        reader.readAsDataURL(blob);
      };
      sendOnStopRef.current = true;
      recorder.start();
      recorderRef.current = recorder;
      setRecording(true);
      setRecordSeconds(0);
      recordTimerRef.current = setInterval(() => {
        setRecordSeconds((value) => {
          if (value + 1 >= 60) {
            finishRecording(true);
            return 60;
          }
          return value + 1;
        });
      }, 1000);
    } catch {
      toast('لم نتمكن من الوصول إلى الميكروفون — اسمح بالوصول من إعدادات الجهاز', 'error');
    }
  };

  useEffect(
    () => () => {
      clearInterval(recordTimerRef.current);
      sendOnStopRef.current = false;
      try {
        if (recorderRef.current && recorderRef.current.state !== 'inactive') recorderRef.current.stop();
      } catch {
        /* ignore */
      }
      recordStreamRef.current?.getTracks().forEach((track) => track.stop());
    },
    []
  );

  const handleReact = async (message, emoji) => {
    setActionMessage(null);
    if (message.pending) return;
    try {
      const res = await api.post(`/chat/messages/${message.id}/reactions`, { emoji });
      setMessages((prev) =>
        prev.map((item) => (item.id === message.id ? { ...item, reactions: res.data.reactions } : item))
      );
    } catch {
      toast('تعذر إضافة التفاعل', 'error');
    }
  };

  const handleDeleteMessage = async (messageId) => {
    if (!window.confirm('حذف هذه الرسالة؟')) return;
    await api.delete(`/chat/messages/${messageId}`);
    setMessages((prev) => prev.filter((m) => m.id !== messageId));
    setActionMessage(null);
    refreshConversations();
  };

  const handleCopy = async (message) => {
    try {
      await navigator.clipboard.writeText(message.content);
    } catch {
      /* clipboard unavailable */
    }
    setActionMessage(null);
  };

  const startReply = (message) => {
    setReplyTo(message);
    setActionMessage(null);
    inputRef.current?.focus();
  };

  const handleDeleteChat = async () => {
    if (!window.confirm('حذف هذه المحادثة نهائياً؟')) return;
    await deleteConversation(Number(id));
    navigate('/chats');
  };

  if (loading) {
    return (
      <div className="h-[100dvh] flex items-center justify-center bg-[#efeae2] dark:bg-[#0b141a]">
        <div className="w-10 h-10 border-4 border-wa-teal border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="h-[100dvh] flex flex-col bg-[#efeae2] dark:bg-[#0b141a]">
      <header className="shrink-0 z-30 bg-gradient-to-l from-[#075E54] to-[#128C7E] dark:from-wa-panel2 dark:to-wa-panel2 text-white shadow-lg shadow-black/10">
        {searchOpen ? (
          <div className="flex items-center gap-2 px-2 py-2.5">
            <button onClick={() => { setSearchOpen(false); setQuery(''); }} className="p-1.5 rounded-full hover:bg-white/10" aria-label="إغلاق البحث">
              <ArrowRight className="w-5 h-5" />
            </button>
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ابحث في هذه المحادثة"
              className="flex-1 bg-white/15 rounded-full px-4 py-2 text-sm text-white placeholder-white/60 outline-none focus:bg-white/20"
            />
            <span className="text-[11px] text-white/70 shrink-0 px-1">{q ? `${visibleMessages.length} نتيجة` : ''}</span>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 px-1.5 py-2">
            <button
              onClick={() => navigate('/chats')}
              className="p-1.5 rounded-full hover:bg-white/10"
              aria-label="رجوع"
            >
              <ArrowRight className="w-5 h-5" />
            </button>
            <button
              onClick={() => other && navigate(`/profile/${other.id}`)}
              className="flex items-center gap-2 flex-1 min-w-0 text-right"
            >
              <Avatar
                name={conversation?.isGroup ? conversation.name : other?.name}
                emoji={conversation?.isGroup ? conversation.avatar : undefined}
                online={!conversation?.isGroup && isOnline(other?.lastSeen)}
                size="sm"
              />
              <span className="min-w-0">
                <span className="block font-semibold text-[15px] truncate">
                  {conversation?.isGroup ? conversation.name : other?.name}
                </span>
                <span className="block text-[11px] text-white/70 truncate">{subtitle}</span>
              </span>
            </button>

            <button
              onClick={() => setSearchOpen(true)}
              className="p-2 rounded-full hover:bg-white/10"
              aria-label="بحث"
            >
              <Search className="w-5 h-5" />
            </button>
            {!conversation?.isGroup && other && conversation?.canCall && (
              <>
                <button
                  onClick={() => navigate(`/call/${other.id}?type=video`)}
                  className="p-2 rounded-full hover:bg-white/10"
                  aria-label="مكالمة فيديو"
                >
                  <Video className="w-5 h-5" />
                </button>
                <button
                  onClick={() => navigate(`/call/${other.id}?type=voice`)}
                  className="p-2 rounded-full hover:bg-white/10"
                  aria-label="مكالمة صوتية"
                >
                  <Phone className="w-5 h-5" />
                </button>
              </>
            )}
            <button
              onClick={() => setMenuOpen(true)}
              className="p-2 rounded-full hover:bg-white/10"
              aria-label="خيارات"
            >
              <MoreVertical className="w-5 h-5" />
            </button>
          </div>
        )}
      </header>

      <div
        className={`chat-wallpaper flex-1 overflow-y-auto px-3 py-3 space-y-1 ${
          prefs.wallpaper ? `wallpaper-${prefs.wallpaper}` : ''
        }`}
        onClick={() => setActionMessage(null)}
      >
        {visibleMessages.length === 0 && (
          <div className="flex justify-center pt-10">
            <span className="bg-[#e1f3fb] dark:bg-wa-panel2 text-slate-500 dark:text-slate-400 text-xs px-3 py-1.5 rounded-lg">
              {q ? 'لا توجد رسائل مطابقة' : 'لا توجد رسائل بعد — قل مرحباً 👋'}
            </span>
          </div>
        )}

        {visibleMessages.map((message, index) => {
          const previous = visibleMessages[index - 1];
          const showDate = !previous || dayLabel(previous.createdAt) !== dayLabel(message.createdAt);
          const mine = message.sender.id === user?.id;
          const read =
            mine && conversation?.otherLastReadAt
              ? new Date(message.createdAt) <= new Date(conversation.otherLastReadAt)
              : false;
          const isImage = message.type === 'image';
          const isAudio = message.type === 'audio';
          const isAction = actionMessage?.id === message.id;

          return (
            <div key={message.id}>
              {showDate && (
                <div className="flex justify-center my-2.5">
                  <span className="bg-[#e1f3fb] dark:bg-wa-panel2 text-slate-500 dark:text-slate-400 text-[11px] px-3 py-1 rounded-lg shadow-sm">
                    {dayLabel(message.createdAt)}
                  </span>
                </div>
              )}
              <div className={`flex ${mine ? 'justify-end' : 'justify-start'} px-1`}>
                <div
                  onClick={(event) => {
                    event.stopPropagation();
                    setActionMessage((prev) => (prev?.id === message.id ? null : message));
                  }}
                  className={`relative max-w-[82%] rounded-2xl px-2.5 py-1.5 shadow-sm transition-transform active:scale-[0.99] ${
                    mine
                      ? 'bg-wa-bubble dark:bg-[#005c4b] rounded-bl-sm'
                      : 'bg-white dark:bg-wa-panel2 rounded-br-sm'
                  }`}
                >
                  {!mine && conversation?.isGroup && (
                    <p className="text-[11px] font-bold text-[#128C7E] dark:text-wa-green mb-0.5">
                      {message.sender.name}
                    </p>
                  )}

                  {message.replyTo && (
                    <div
                      className={`mb-1 rounded-lg border-r-[3px] px-2 py-1 ${
                        mine
                          ? 'border-white/70 bg-black/10'
                          : 'border-[#128C7E] dark:border-wa-green bg-black/5 dark:bg-black/20'
                      }`}
                    >
                      <p className={`text-[11px] font-bold ${mine ? 'text-white/90' : 'text-[#128C7E] dark:text-wa-green'}`}>
                        {message.replyTo.sender?.name || 'رسالة'}
                      </p>
                      <p className={`text-[12px] truncate ${mine ? 'text-white/75' : 'text-slate-500 dark:text-slate-400'}`}>
                        {quoteText(message.replyTo)}
                      </p>
                    </div>
                  )}

                  {isImage ? (
                    <img
                      src={message.content}
                      alt="صورة"
                      className="rounded-xl max-h-72 w-auto max-w-full object-cover mb-1"
                    />
                  ) : isAudio ? (
                    <audio
                      controls
                      preload="metadata"
                      src={message.content}
                      className="w-[230px] max-w-full my-0.5"
                    />
                  ) : (
                    <p className="text-[14.5px] leading-relaxed whitespace-pre-wrap break-words text-slate-800 dark:text-wa-ink">
                      <Highlight text={message.content} query={q} />
                    </p>
                  )}

                  <div className="flex items-center justify-end gap-1 mt-0.5">
                    <span className="text-[10px] text-slate-400">{formatTime(message.createdAt)}</span>
                    {mine &&
                      (message.pending ? (
                        <Clock className="w-3 h-3 text-slate-400" aria-label="بانتظار الاتصال" />
                      ) : (
                        <CheckCheck className={`w-3.5 h-3.5 ${read ? 'text-sky-500' : 'text-slate-400'}`} />
                      ))}
                  </div>

                  {message.reactions?.length > 0 && (
                    <div className="flex flex-wrap justify-end gap-0.5 mt-0.5">
                      {summarizeReactions(message.reactions).map(({ emoji, count }) => (
                        <span
                          key={emoji}
                          className="rounded-full bg-black/[0.06] dark:bg-white/10 px-1.5 py-[1px] text-[11px] leading-4"
                        >
                          {emoji}
                          {count > 1 ? ` ${count}` : ''}
                        </span>
                      ))}
                    </div>
                  )}

                  {isAction && (
                    <div
                      className={`absolute -top-[86px] z-20 flex flex-col items-stretch gap-1 ${
                        mine ? 'left-0' : 'right-0'
                      }`}
                    >
                      {!message.pending && (
                        <div className="flex justify-center gap-0.5 rounded-xl bg-white dark:bg-[#233138] px-1.5 py-1 shadow-lg ring-1 ring-black/5">
                          {QUICK_REACTIONS.map((emoji) => (
                            <button
                              key={emoji}
                              onClick={(event) => {
                                event.stopPropagation();
                                handleReact(message, emoji);
                              }}
                              className="text-lg leading-none px-1 py-0.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10"
                              aria-label={`تفاعل ${emoji}`}
                            >
                              {emoji}
                            </button>
                          ))}
                        </div>
                      )}
                      <div className="flex overflow-hidden rounded-xl bg-white dark:bg-[#233138] shadow-lg ring-1 ring-black/5">
                      <button
                        onClick={(event) => {
                          event.stopPropagation();
                          startReply(message);
                        }}
                        className="flex items-center gap-1 px-3 py-2 text-xs font-semibold text-slate-600 dark:text-wa-ink hover:bg-black/5"
                      >
                        <CornerUpLeft className="w-3.5 h-3.5" />
                        رد
                      </button>
                      {!isImage && (
                        <button
                          onClick={(event) => {
                            event.stopPropagation();
                            handleCopy(message);
                          }}
                          className="flex items-center gap-1 px-3 py-2 text-xs font-semibold text-slate-600 dark:text-wa-ink hover:bg-black/5"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          نسخ
                        </button>
                      )}
                      {mine && !message.pending && (
                        <button
                          onClick={(event) => {
                            event.stopPropagation();
                            handleDeleteMessage(message.id);
                          }}
                          className="flex items-center gap-1 px-3 py-2 text-xs font-semibold text-rose-500 hover:bg-rose-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          حذف
                        </button>
                      )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      <div className="shrink-0 bg-[#f0f2f5] dark:bg-wa-panel2 border-t border-black/5 dark:border-white/5">
        {replyTo && (
          <div className="flex items-center gap-2 px-3 pt-2">
            <CornerUpLeft className="w-4 h-4 text-wa-teal dark:text-wa-green shrink-0" />
            <div className="flex-1 min-w-0 border-r-2 border-wa-teal dark:border-wa-green pr-2">
              <p className="text-[11px] font-bold text-wa-teal dark:text-wa-green truncate">
                الرد على {replyTo.sender?.name}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{quoteText(replyTo)}</p>
            </div>
            <button
              onClick={() => setReplyTo(null)}
              className="p-1.5 rounded-full text-slate-500 hover:bg-black/5 dark:hover:bg-white/5"
              aria-label="إلغاء الرد"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
        {showEmoji && (
          <div className="grid grid-cols-8 gap-1 px-3 pt-2 pb-1 max-h-36 overflow-y-auto">
            {EMOJIS.map((emoji) => (
              <button
                key={emoji}
                onClick={() => setText((prev) => prev + emoji)}
                className="text-xl py-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/5"
              >
                {emoji}
              </button>
            ))}
          </div>
        )}
        {recording ? (
          <div className="flex items-center gap-3 px-3 py-3">
            <button
              onClick={() => finishRecording(false)}
              className="w-10 h-10 rounded-full bg-black/5 dark:bg-white/10 text-rose-500 flex items-center justify-center"
              aria-label="إلغاء التسجيل"
            >
              <X className="w-5 h-5" />
            </button>
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse" />
            <span className="font-mono text-sm text-slate-700 dark:text-wa-ink">
              {formatDuration(recordSeconds)}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">جارٍ تسجيل رسالة صوتية...</span>
            <button
              onClick={() => finishRecording(true)}
              className="ms-auto w-11 h-11 rounded-full bg-wa-green text-white flex items-center justify-center active:scale-95 transition-transform"
              aria-label="إرسال الرسالة الصوتية"
            >
              <Send className="w-5 h-5 -scale-x-100" />
            </button>
          </div>
        ) : (
        <div className="flex items-end gap-1 px-2 py-2">
          <button
            onClick={() => setShowEmoji((v) => !v)}
            className={`p-2 rounded-full ${showEmoji ? 'text-wa-teal dark:text-wa-green' : 'text-slate-500 dark:text-slate-400'}`}
            aria-label="رموز تعبيرية"
          >
            <Smile className="w-6 h-6" />
          </button>
          <label className="p-2 text-slate-500 dark:text-slate-400 cursor-pointer" aria-label="إرفاق صورة">
            <Paperclip className="w-6 h-6" />
            <input type="file" accept="image/*" className="hidden" onChange={handleImage} />
          </label>
          <input
            ref={inputRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            placeholder={replyTo ? 'اكتب ردك' : 'اكتب رسالة'}
            className="flex-1 bg-white dark:bg-[#2a3942] rounded-full px-4 py-2.5 text-sm text-slate-800 dark:text-wa-ink placeholder-slate-400 outline-none"
          />
          {text.trim() ? (
            <button
              onClick={handleSend}
              disabled={sending}
              className="w-11 h-11 rounded-full bg-wa-green disabled:opacity-40 text-white flex items-center justify-center active:scale-95 transition-transform"
              aria-label="إرسال"
            >
              <Send className="w-5 h-5 -scale-x-100" />
            </button>
          ) : (
            <button
              onClick={startRecording}
              disabled={sending}
              className="w-11 h-11 rounded-full bg-wa-green disabled:opacity-40 text-white flex items-center justify-center active:scale-95 transition-transform"
              aria-label="تسجيل رسالة صوتية"
            >
              <Mic className="w-5 h-5" />
            </button>
          )}
        </div>
        )}
      </div>

      <Sheet open={menuOpen} onClose={() => setMenuOpen(false)} title={conversation?.isGroup ? conversation.name : other?.name}>
        <div className="space-y-1">
          {!conversation?.isGroup && other && (
            <button
              onClick={() => {
                setMenuOpen(false);
                navigate(`/profile/${other.id}`);
              }}
              className="w-full flex items-center gap-3 px-3 py-3 rounded-xl hover:bg-black/5 dark:hover:bg-white/5 text-slate-700 dark:text-wa-ink"
            >
              <User className="w-5 h-5" />
              <span className="text-sm font-medium">عرض الملف الشخصي</span>
            </button>
          )}
          <button
            onClick={() => {
              setMenuOpen(false);
              setSearchOpen(true);
            }}
            className="w-full flex items-center gap-3 px-3 py-3 rounded-xl hover:bg-black/5 dark:hover:bg-white/5 text-slate-700 dark:text-wa-ink"
          >
            <Search className="w-5 h-5" />
            <span className="text-sm font-medium">بحث في المحادثة</span>
          </button>
          <button
            onClick={() => {
              updateConversation(Number(id), { muted: !chatItem?.muted });
              setMenuOpen(false);
            }}
            className="w-full flex items-center gap-3 px-3 py-3 rounded-xl hover:bg-black/5 dark:hover:bg-white/5 text-slate-700 dark:text-wa-ink"
          >
            {chatItem?.muted ? <Bell className="w-5 h-5" /> : <BellOff className="w-5 h-5" />}
            <span className="text-sm font-medium">
              {chatItem?.muted ? 'إلغاء كتم الإشعارات' : 'كتم الإشعارات'}
            </span>
          </button>
          <button
            onClick={handleDeleteChat}
            className="w-full flex items-center gap-3 px-3 py-3 rounded-xl hover:bg-rose-50 dark:hover:bg-rose-500/10 text-rose-500"
          >
            <Trash2 className="w-5 h-5" />
            <span className="text-sm font-medium">حذف المحادثة</span>
          </button>
        </div>
      </Sheet>
    </div>
  );
}
