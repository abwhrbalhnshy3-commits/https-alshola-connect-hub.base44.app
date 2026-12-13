import { useEffect, useRef, useState } from 'react';
import { Eraser, Send, Sparkles } from 'lucide-react';
import TypingDots from '../components/TypingDots';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';

const STORAGE_KEY = 'qurb.assistant.history';

const GREETING = {
  id: 'welcome',
  role: 'assistant',
  content:
    'أهلاً بك! أنا مساعد قُرب ✨\nأستطيع كتابة الرسائل، اقتراح ردود، إعادة الصياغة والتلخيص، وشرح ميزات التطبيق.\n\nجرّب أحد الاقتراحات بالأسفل أو اكتب طلبك.',
};

const QUICK = [
  { label: 'اكتب رسالة اعتذار', text: 'اكتب رسالة اعتذار عن تأخري في الرد' },
  { label: 'اقترح ردوداً', text: 'اقترح ردوداً على هذه الرسالة: ' },
  { label: 'أعد صياغة نص', text: 'أعد صياغة: ' },
  { label: 'لخّص نصاً', text: 'لخّص: ' },
  { label: 'ميزات قُرب', text: 'ما ميزات تطبيق قُرب؟' },
];

const newId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

function loadHistory() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    if (Array.isArray(parsed) && parsed.length) return parsed;
  } catch (error) {
    // تاريخ تالف — نبدأ من جديد
  }
  return [GREETING];
}

export default function Assistant() {
  const { token, user } = useAuth();
  const [messages, setMessages] = useState(loadHistory);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const bottomRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, busy]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-40)));
    } catch (error) {
      // التخزين ممتلئ أو غير متاح
    }
  }, [messages]);

  const send = async (value) => {
    const content = String(value ?? text).trim();
    if (!content || busy) return;

    const next = [...messages, { id: newId(), role: 'user', content }];
    setMessages(next);
    setText('');
    setBusy(true);
    setError('');

    try {
      const history = next
        .filter((message) => message.id !== 'welcome')
        .map((message) => ({ role: message.role, content: message.content }));
      const data = await api('/api/assistant', { method: 'POST', body: { messages: history }, token });
      setMessages((current) => [...current, { id: newId(), role: 'assistant', content: data.reply }]);
    } catch (problem) {
      setError(problem.message);
    } finally {
      setBusy(false);
    }
  };

  const clear = () => {
    setMessages([GREETING]);
    setError('');
  };

  return (
    <div className="flex flex-1 flex-col">
      <header className="sticky top-0 z-10 flex items-center gap-3 border-b border-white/5 bg-ink-900/90 px-4 pb-3 pt-4 backdrop-blur">
        <div className="grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br from-emerald-400 to-qurb text-ink-950 shadow-glow">
          <Sparkles size={20} />
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="text-lg font-extrabold leading-none">المساعد الذكي</h1>
          <p className="mt-1 text-[11px] text-slate-500">كتابة · ردود · تلخيص · مساعدة</p>
        </div>
        <button
          type="button"
          onClick={clear}
          aria-label="محادثة جديدة"
          className="grid h-9 w-9 place-items-center rounded-full text-slate-400 transition hover:bg-white/5"
        >
          <Eraser size={17} />
        </button>
      </header>

      <div className="flex-1 space-y-2 overflow-y-auto px-3 py-4">
        {messages.map((message) => {
          const mine = message.role === 'user';
          return (
            <div key={message.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[85%] whitespace-pre-wrap break-words px-3.5 py-2.5 text-[14px] leading-relaxed ${
                  mine ? 'bubble-out' : 'rounded-2xl rounded-tr-md border border-white/5 bg-ink-850 text-slate-100'
                }`}
              >
                {message.content}
              </div>
            </div>
          );
        })}

        {busy && (
          <div className="flex justify-start">
            <div className="rounded-2xl rounded-tr-md border border-white/5 bg-ink-850 px-4 py-3">
              <TypingDots />
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {error && <p className="px-4 pb-1 text-center text-[12px] text-rose-300">{error}</p>}

      <div className="safe-bottom border-t border-white/5 bg-ink-900/95 px-3 pt-2.5 backdrop-blur">
        <div className="mb-2 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
          {QUICK.map((chip) => (
            <button
              key={chip.label}
              type="button"
              onClick={() => {
                setText(chip.text);
                inputRef.current?.focus();
              }}
              className="shrink-0 rounded-full border border-white/10 bg-ink-850 px-3 py-1.5 text-[11px] font-bold text-slate-300 transition hover:border-qurb/40 hover:text-qurb"
            >
              {chip.label}
            </button>
          ))}
        </div>
        <div className="flex items-end gap-2">
          <textarea
            ref={inputRef}
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                send();
              }
            }}
            rows={1}
            placeholder="اكتب طلبك للمساعد..."
            className="max-h-28 flex-1 resize-none rounded-2xl border border-white/5 bg-ink-850 px-4 py-3 text-[15px] text-slate-100 placeholder:text-slate-500 outline-none focus:border-qurb/60"
          />
          <button
            type="button"
            onClick={() => send()}
            disabled={!text.trim() || busy}
            aria-label="إرسال"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-gradient-to-l from-emerald-400 to-qurb text-ink-950 shadow-glow transition active:scale-95 disabled:opacity-40 disabled:shadow-none"
          >
            <Send size={18} className="-scale-x-100" />
          </button>
        </div>
        <p className="mt-1.5 pb-1 text-center text-[10px] text-slate-600">
          مساعد قُرب يعمل محلياً داخل التطبيق · {user?.name || ''}
        </p>
      </div>
    </div>
  );
}
