import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowRight, Check, CheckCheck, Send } from 'lucide-react';
import Avatar from '../components/Avatar';
import TypingDots from '../components/TypingDots';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { presenceText, timeShort } from '../lib/format';
import { usePresence } from '../lib/presence';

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
  const online = usePresence(socket);
  const onlineIds = new Set(online);
  const bottomRef = useRef(null);
  const typingTimer = useRef(null);
  const lastTypingSent = useRef(0);

  useEffect(() => {
    let alive = true;
    setMessages([]);
    setConversation(null);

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

    socket.on('message:new', onMessage);
    socket.on('conversation:read', onRead);
    socket.on('typing', onTyping);

    return () => {
      socket.off('message:new', onMessage);
      socket.off('conversation:read', onRead);
      socket.off('typing', onTyping);
      socket.emit('typing', { conversationId, typing: false });
    };
  }, [socket, conversationId, user?.id, token]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, typing]);

  const send = async () => {
    const body = text.trim();
    if (!body) return;

    setText('');
    setError('');
    clearTimeout(typingTimer.current);
    socket?.emit('typing', { conversationId, typing: false });

    if (socket?.connected) {
      socket.emit('message:send', { conversationId, body }, (response) => {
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
      const message = await api(`/api/conversations/${conversationId}/messages`, { method: 'POST', body: { body }, token });
      setMessages((current) => (current.some((item) => item.id === message.id) ? current : [...current, message]));
    } catch (problem) {
      setError(problem.message);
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
        <Avatar user={other} size={40} online={isOnline} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold leading-tight">{other?.name || '...'}</p>
          <p className="mt-0.5 truncate text-[11px] text-slate-500">
            {typing ? <span className="font-bold text-qurb">يكتب الآن...</span> : presenceText(other?.lastSeen, isOnline)}
          </p>
        </div>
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
                <div className={`max-w-[80%] ${mine ? 'bubble-out' : 'bubble-in'}`}>
                  <p className="whitespace-pre-wrap break-words">{message.body}</p>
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
          <button
            type="button"
            onClick={send}
            disabled={!text.trim()}
            aria-label="إرسال"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-gradient-to-l from-emerald-400 to-qurb text-ink-950 shadow-glow transition active:scale-95 disabled:opacity-40 disabled:shadow-none"
          >
            <Send size={18} className="-scale-x-100" />
          </button>
        </div>
      </div>
    </div>
  );
}
