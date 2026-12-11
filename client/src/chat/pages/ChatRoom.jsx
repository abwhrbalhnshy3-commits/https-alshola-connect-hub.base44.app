import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  BellOff,
  CheckCheck,
  MoreVertical,
  Paperclip,
  Phone,
  Send,
  Smile,
  Trash2,
  User,
  Video,
} from 'lucide-react';
import api from '../../api';
import { useAuth } from '../../context/AuthContext';
import { useChat } from '../ChatContext';
import Avatar from '../components/Avatar';
import Sheet from '../components/Sheet';
import { dayLabel, fileToDataUrl, formatTime, isOnline, lastSeenText } from '../utils';

const EMOJIS = [
  '😀', '😂', '😍', '🥰', '😎', '🤔', '👍', '🙏',
  '❤️', '🔥', '🎉', '😢', '😡', '🤝', '🌹', '☀️',
  '🌙', '🍰', '☕', '✅', '📷', '🎨', '💻', '🌊',
];

export default function ChatRoom() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { conversations, refreshConversations, updateConversation, deleteConversation, prefs } = useChat();

  const [conversation, setConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [showEmoji, setShowEmoji] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [messageMenu, setMessageMenu] = useState(null);
  const endRef = useRef(null);

  const load = useCallback(async () => {
    try {
      const res = await api.get(`/chat/conversations/${id}/messages`);
      setConversation(res.data.conversation);
      setMessages(res.data.messages);
    } catch {
      /* keep last known state */
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    setLoading(true);
    setMessages([]);
    setConversation(null);
    load();
    const timer = setInterval(load, 3000);
    return () => clearInterval(timer);
  }, [load]);

  const lastMessageId = messages[messages.length - 1]?.id;

  useEffect(() => {
    if (!lastMessageId) return;
    api.post(`/chat/conversations/${id}/read`).catch(() => {});
    refreshConversations();
  }, [lastMessageId, id, refreshConversations]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [messages.length, loading]);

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

  const sendMessage = async (payload) => {
    const res = await api.post(`/chat/conversations/${id}/messages`, payload);
    setMessages((prev) => [...prev, res.data.message]);
    refreshConversations();
  };

  const handleSend = async () => {
    const content = text.trim();
    if (!content || sending) return;
    setText('');
    setShowEmoji(false);
    setSending(true);
    try {
      await sendMessage({ content });
    } finally {
      setSending(false);
    }
  };

  const handleImage = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setSending(true);
    try {
      const dataUrl = await fileToDataUrl(file);
      await sendMessage({ content: dataUrl, type: 'image' });
    } finally {
      setSending(false);
    }
  };

  const handleDeleteMessage = async (messageId) => {
    if (!window.confirm('حذف هذه الرسالة؟')) return;
    await api.delete(`/chat/messages/${messageId}`);
    setMessages((prev) => prev.filter((m) => m.id !== messageId));
    setMessageMenu(null);
    refreshConversations();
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
      <header className="shrink-0 z-30 bg-gradient-to-l from-[#075E54] to-[#128C7E] dark:from-wa-panel2 dark:to-wa-panel2 text-white shadow-md">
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

          {!conversation?.isGroup && other && (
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
      </header>

      <div
        className={`chat-wallpaper flex-1 overflow-y-auto px-3 py-3 space-y-1 ${
          prefs.wallpaper ? `wallpaper-${prefs.wallpaper}` : ''
        }`}
        onClick={() => setMessageMenu(null)}
      >
        {messages.length === 0 && (
          <div className="flex justify-center pt-10">
            <span className="bg-[#e1f3fb] dark:bg-wa-panel2 text-slate-500 dark:text-slate-400 text-xs px-3 py-1.5 rounded-lg">
              لا توجد رسائل بعد — قل مرحباً 👋
            </span>
          </div>
        )}

        {messages.map((message, index) => {
          const previous = messages[index - 1];
          const showDate = !previous || dayLabel(previous.createdAt) !== dayLabel(message.createdAt);
          const mine = message.sender.id === user?.id;
          const read =
            mine && conversation?.otherLastReadAt
              ? new Date(message.createdAt) <= new Date(conversation.otherLastReadAt)
              : false;
          const isImage = message.type === 'image';

          return (
            <div key={message.id}>
              {showDate && (
                <div className="flex justify-center my-2">
                  <span className="bg-[#e1f3fb] dark:bg-wa-panel2 text-slate-500 dark:text-slate-400 text-[11px] px-3 py-1 rounded-lg shadow-sm">
                    {dayLabel(message.createdAt)}
                  </span>
                </div>
              )}
              <div className={`flex ${mine ? 'justify-end' : 'justify-start'} px-1`}>
                <div
                  onClick={(event) => {
                    event.stopPropagation();
                    if (mine) setMessageMenu((prev) => (prev === message.id ? null : message.id));
                  }}
                  className={`relative max-w-[80%] rounded-2xl px-2.5 py-1.5 shadow-sm ${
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

                  {isImage ? (
                    <img
                      src={message.content}
                      alt="صورة"
                      className="rounded-xl max-h-72 w-auto max-w-full object-cover mb-1"
                    />
                  ) : (
                    <p className="text-[14.5px] leading-relaxed whitespace-pre-wrap break-words text-slate-800 dark:text-wa-ink">
                      {message.content}
                    </p>
                  )}

                  <div className="flex items-center justify-end gap-1 mt-0.5">
                    <span className="text-[10px] text-slate-400">{formatTime(message.createdAt)}</span>
                    {mine && (
                      <CheckCheck className={`w-3.5 h-3.5 ${read ? 'text-sky-500' : 'text-slate-400'}`} />
                    )}
                  </div>

                  {messageMenu === message.id && mine && (
                    <div className="absolute -top-10 left-0 z-20 flex overflow-hidden rounded-xl bg-white dark:bg-[#233138] shadow-lg">
                      <button
                        onClick={(event) => {
                          event.stopPropagation();
                          handleDeleteMessage(message.id);
                        }}
                        className="flex items-center gap-1 px-3 py-2 text-xs font-semibold text-rose-500"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        حذف
                      </button>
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
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            placeholder="اكتب رسالة"
            className="flex-1 bg-white dark:bg-[#2a3942] rounded-full px-4 py-2.5 text-sm text-slate-800 dark:text-wa-ink placeholder-slate-400 outline-none"
          />
          <button
            onClick={handleSend}
            disabled={!text.trim() || sending}
            className="w-11 h-11 rounded-full bg-wa-green disabled:opacity-40 text-white flex items-center justify-center active:scale-95 transition-transform"
            aria-label="إرسال"
          >
            <Send className="w-5 h-5 -scale-x-100" />
          </button>
        </div>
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
