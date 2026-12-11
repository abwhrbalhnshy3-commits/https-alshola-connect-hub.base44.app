import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Eye, Send, Trash2, X } from 'lucide-react';
import api from '../../api';
import { useChat } from '../ChatContext';
import Avatar from '../components/Avatar';
import { formatChatTime } from '../utils';

export default function StatusViewer() {
  const { userId } = useParams();
  const navigate = useNavigate();
  const { statuses, refreshStatuses, createDirect, refreshConversations } = useChat();
  const [index, setIndex] = useState(0);
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);

  const items = useMemo(
    () =>
      statuses
        .filter((s) => s.user.id === Number(userId))
        .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt)),
    [statuses, userId]
  );

  const current = items[index];

  const next = useCallback(() => {
    if (index + 1 < items.length) setIndex(index + 1);
    else navigate('/status');
  }, [index, items.length, navigate]);

  const previous = useCallback(() => {
    if (index > 0) setIndex(index - 1);
  }, [index]);

  useEffect(() => {
    if (!current) return undefined;
    const timer = setTimeout(next, 5000);
    return () => clearTimeout(timer);
  }, [current, next]);

  useEffect(() => {
    if (current && !current.isMine) {
      api.post(`/chat/statuses/${current.id}/view`).catch(() => {});
    }
  }, [current]);

  const deleteStatus = async () => {
    if (!current || !window.confirm('حذف هذه الحالة؟')) return;
    await api.delete(`/chat/statuses/${current.id}`);
    await refreshStatuses();
    navigate('/status');
  };

  const sendReply = async () => {
    const content = reply.trim();
    if (!content || !current || sending) return;
    setSending(true);
    try {
      const conversation = await createDirect(current.user.id);
      await api.post(`/chat/conversations/${conversation.id}/messages`, { content });
      await refreshConversations();
      navigate(`/chat/${conversation.id}`);
    } finally {
      setSending(false);
    }
  };

  if (!current) {
    return (
      <div className="fixed inset-0 z-[90] mx-auto max-w-[480px] bg-black text-white flex flex-col items-center justify-center gap-4">
        <p className="text-slate-300">لا توجد حالة متاحة</p>
        <button onClick={() => navigate('/status')} className="bg-white text-black px-5 py-2 rounded-full text-sm font-bold">
          رجوع
        </button>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[90] mx-auto max-w-[480px] bg-black text-white flex flex-col">
      <div className="px-3 pt-3 pb-2">
        <div className="flex gap-1 mb-3">
          {items.map((status, i) => (
            <div key={status.id} className="flex-1 h-0.5 bg-white/30 rounded-full overflow-hidden">
              {i < index && <div className="h-full w-full bg-white" />}
              {i === index && <div className="h-full bg-white status-progress" />}
            </div>
          ))}
        </div>
        <div className="flex items-center gap-2.5">
          <Avatar name={current.user.name} size="sm" />
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-sm truncate">{current.user.name}</p>
            <p className="text-[11px] text-white/60">{formatChatTime(current.createdAt)}</p>
          </div>
          <button onClick={() => navigate('/status')} className="p-2 rounded-full hover:bg-white/10" aria-label="إغلاق">
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      <div className="relative flex-1 min-h-0">
        {current.type === 'image' ? (
          <div className="absolute inset-0 flex items-center justify-center bg-black">
            <img src={current.content} alt="حالة" className="max-h-full max-w-full object-contain" />
          </div>
        ) : (
          <div
            className="absolute inset-0 flex items-center justify-center px-8"
            style={{ backgroundColor: current.background }}
          >
            <p className="text-white text-2xl font-bold text-center leading-relaxed whitespace-pre-wrap break-words">
              {current.content}
            </p>
          </div>
        )}

        <button onClick={next} className="absolute inset-y-0 left-0 w-1/2" aria-label="التالي" />
        <button onClick={previous} className="absolute inset-y-0 right-0 w-1/2" aria-label="السابق" />
      </div>

      {current.isMine ? (
        <div className="px-4 py-4 flex items-center justify-between bg-black/40">
          <span className="flex items-center gap-1.5 text-sm text-white/80">
            <Eye className="w-4 h-4" />
            {current.viewCount} مشاهدة
          </span>
          <button
            onClick={deleteStatus}
            className="flex items-center gap-1.5 text-sm text-rose-400 font-semibold"
          >
            <Trash2 className="w-4 h-4" />
            حذف الحالة
          </button>
        </div>
      ) : (
        <div className="px-3 py-3 flex items-center gap-2 bg-black/40">
          <input
            value={reply}
            onChange={(e) => setReply(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && sendReply()}
            placeholder={`رد على ${current.user.name}`}
            className="flex-1 bg-white/10 border border-white/20 rounded-full px-4 py-2.5 text-sm text-white placeholder-white/50 outline-none"
          />
          <button
            onClick={sendReply}
            disabled={!reply.trim() || sending}
            className="w-10 h-10 rounded-full bg-wa-green disabled:opacity-40 flex items-center justify-center"
            aria-label="إرسال الرد"
          >
            <Send className="w-5 h-5 -scale-x-100" />
          </button>
        </div>
      )}
    </div>
  );
}
