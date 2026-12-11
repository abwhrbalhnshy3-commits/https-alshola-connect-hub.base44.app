import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Camera, Eye, Image as ImageIcon, Plus, Type, X } from 'lucide-react';
import api from '../../api';
import { useChat } from '../ChatContext';
import Avatar from '../components/Avatar';
import Sheet from '../components/Sheet';
import { fileToDataUrl, formatChatTime } from '../utils';

const BACKGROUNDS = ['#075E54', '#128C7E', '#7C3AED', '#0369A1', '#BE185D', '#B45309', '#334155', '#065F46'];

export default function Status() {
  const { statuses, user, refreshStatuses } = useChat();
  const navigate = useNavigate();
  const [composerOpen, setComposerOpen] = useState(false);
  const [mode, setMode] = useState('text');
  const [text, setText] = useState('');
  const [background, setBackground] = useState(BACKGROUNDS[0]);
  const [image, setImage] = useState('');
  const [posting, setPosting] = useState(false);

  const mine = useMemo(
    () => statuses.filter((s) => s.isMine).sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt)),
    [statuses]
  );

  const groups = useMemo(() => {
    const map = {};
    statuses
      .filter((s) => !s.isMine)
      .forEach((status) => {
        if (!map[status.user.id]) map[status.user.id] = { user: status.user, items: [] };
        map[status.user.id].items.push(status);
      });
    return Object.values(map)
      .map((group) => ({
        ...group,
        items: group.items.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt)),
        latest: group.items.reduce(
          (max, item) => (new Date(item.createdAt) > new Date(max) ? item.createdAt : max),
          group.items[0].createdAt
        ),
        unseen: group.items.some((item) => !item.viewed),
      }))
      .sort((a, b) => new Date(b.latest) - new Date(a.latest));
  }, [statuses]);

  const resetComposer = () => {
    setText('');
    setImage('');
    setMode('text');
    setBackground(BACKGROUNDS[0]);
  };

  const closeComposer = () => {
    setComposerOpen(false);
    resetComposer();
  };

  const postStatus = async () => {
    if (mode === 'text' && !text.trim()) return;
    if (mode === 'image' && !image) return;
    setPosting(true);
    try {
      await api.post('/chat/statuses', {
        content: mode === 'image' ? image : text.trim(),
        type: mode,
        background,
      });
      await refreshStatuses();
      closeComposer();
    } finally {
      setPosting(false);
    }
  };

  const pickImage = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const dataUrl = await fileToDataUrl(file, 1400, 0.8);
    setImage(dataUrl);
    setMode('image');
  };

  return (
    <div className="min-h-[100dvh] pb-24 bg-[#f0f2f5] dark:bg-[#0b141a]">
      <header className="sticky top-0 z-30 bg-gradient-to-l from-[#075E54] to-[#128C7E] dark:from-wa-panel2 dark:to-wa-panel2 text-white shadow-md">
        <div className="px-4 py-4 flex items-center justify-between">
          <h1 className="text-xl font-bold">الحالات</h1>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setComposerOpen(true)}
              className="p-2 rounded-full hover:bg-white/10"
              aria-label="إضافة حالة"
            >
              <Camera className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      <div className="bg-white dark:bg-wa-panel">
        <div className="px-4 py-3 flex items-center gap-3 border-b border-black/5 dark:border-white/5">
          <button
            onClick={() => (mine.length ? navigate(`/status/${user.id}`) : setComposerOpen(true))}
            aria-label="حالتي"
          >
            <Avatar name={user?.name} size="md" />
          </button>
          <div
            className="flex-1 min-w-0 cursor-pointer"
            role="button"
            tabIndex={0}
            onClick={() => (mine.length ? navigate(`/status/${user.id}`) : setComposerOpen(true))}
            onKeyDown={(e) => e.key === 'Enter' && (mine.length ? navigate(`/status/${user.id}`) : setComposerOpen(true))}
          >
            <p className="font-semibold text-[15px] text-slate-800 dark:text-wa-ink">حالتي</p>
            <p className="text-xs text-slate-400 truncate">
              {mine.length
                ? `${mine.length} تحديث • ${formatChatTime(mine[mine.length - 1].createdAt)}`
                : 'اضغط لإضافة تحديث للحالة'}
            </p>
          </div>
          {mine.length > 0 && (
            <button
              onClick={() => navigate(`/status/${user.id}`)}
              className="text-xs text-[#128C7E] dark:text-wa-green font-semibold flex items-center gap-1"
            >
              <Eye className="w-4 h-4" />
              {mine.reduce((sum, s) => sum + s.viewCount, 0)}
            </button>
          )}
          <button
            onClick={() => setComposerOpen(true)}
            className="w-9 h-9 rounded-full bg-[#e7f5ea] dark:bg-wa-green/10 text-[#128C7E] dark:text-wa-green flex items-center justify-center"
            aria-label="إضافة حالة"
          >
            <Plus className="w-5 h-5" />
          </button>
        </div>
      </div>

      <div className="px-4 pt-4 pb-2">
        <p className="text-xs font-bold text-slate-400 dark:text-slate-500">التحديثات الأخيرة</p>
      </div>

      {groups.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 px-8 text-center">
          <div className="w-16 h-16 rounded-full bg-[#e7f5ea] dark:bg-wa-panel2 flex items-center justify-center mb-4">
            <Camera className="w-7 h-7 text-[#128C7E] dark:text-wa-green" />
          </div>
          <p className="font-semibold text-slate-700 dark:text-wa-ink">لا توجد تحديثات من جهات اتصالك</p>
          <p className="text-sm text-slate-400 mt-1">شارك أول حالة وشاهد حالات أصدقائك</p>
        </div>
      ) : (
        <div className="bg-white dark:bg-wa-panel divide-y divide-black/5 dark:divide-white/5">
          {groups.map((group) => (
            <button
              key={group.user.id}
              onClick={() => navigate(`/status/${group.user.id}`)}
              className="w-full flex items-center gap-3 px-4 py-3 text-right hover:bg-[#f5f6f6] dark:hover:bg-wa-panel2/60 transition-colors"
            >
              <span
                className={`p-[2.5px] rounded-full ${
                  group.unseen
                    ? 'bg-gradient-to-tr from-wa-green to-[#128C7E]'
                    : 'bg-slate-300 dark:bg-slate-600'
                }`}
              >
                <span className="block p-[2px] rounded-full bg-white dark:bg-wa-panel">
                  <Avatar name={group.user.name} size="md" />
                </span>
              </span>
              <span className="flex-1 min-w-0">
                <span className="block font-semibold text-[15px] text-slate-800 dark:text-wa-ink truncate">
                  {group.user.name}
                </span>
                <span className="block text-xs text-slate-400 mt-0.5">
                  {group.items.length} تحديث • {formatChatTime(group.latest)}
                </span>
              </span>
              {group.unseen && <span className="w-2.5 h-2.5 rounded-full bg-wa-green shrink-0" />}
            </button>
          ))}
        </div>
      )}

      <Sheet open={composerOpen} onClose={closeComposer} title="إضافة حالة">
        <div className="flex gap-2 mb-3">
          <button
            onClick={() => setMode('text')}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-sm font-semibold ${
              mode === 'text'
                ? 'bg-[#128C7E] text-white'
                : 'bg-black/5 dark:bg-white/5 text-slate-600 dark:text-slate-300'
            }`}
          >
            <Type className="w-4 h-4" />
            نص
          </button>
          <label
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-sm font-semibold cursor-pointer ${
              mode === 'image'
                ? 'bg-[#128C7E] text-white'
                : 'bg-black/5 dark:bg-white/5 text-slate-600 dark:text-slate-300'
            }`}
          >
            <ImageIcon className="w-4 h-4" />
            صورة
            <input type="file" accept="image/*" className="hidden" onChange={pickImage} />
          </label>
        </div>

        {mode === 'image' ? (
          image ? (
            <div className="relative rounded-2xl overflow-hidden bg-black">
              <img src={image} alt="معاينة الحالة" className="w-full max-h-72 object-contain" />
              <button
                onClick={() => setImage('')}
                className="absolute top-2 left-2 w-8 h-8 rounded-full bg-black/60 text-white flex items-center justify-center"
                aria-label="إزالة الصورة"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <label className="flex flex-col items-center justify-center h-48 rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-600 text-slate-400 cursor-pointer">
              <ImageIcon className="w-8 h-8 mb-2" />
              <span className="text-sm">اختر صورة من جهازك</span>
              <input type="file" accept="image/*" className="hidden" onChange={pickImage} />
            </label>
          )
        ) : (
          <div
            className="rounded-2xl p-4 min-h-40 flex items-center justify-center"
            style={{ backgroundColor: background }}
          >
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={300}
              placeholder="اكتب حالتك..."
              className="w-full bg-transparent text-white text-center text-xl font-bold placeholder-white/50 outline-none resize-none"
              rows={3}
            />
          </div>
        )}

        {mode === 'text' && (
          <div className="flex items-center justify-center gap-2 mt-3">
            {BACKGROUNDS.map((color) => (
              <button
                key={color}
                onClick={() => setBackground(color)}
                style={{ backgroundColor: color }}
                className={`w-8 h-8 rounded-full transition-transform ${
                  background === color ? 'ring-2 ring-offset-2 ring-slate-400 scale-110' : ''
                }`}
                aria-label={`لون ${color}`}
              />
            ))}
          </div>
        )}

        <button
          onClick={postStatus}
          disabled={posting || (mode === 'text' ? !text.trim() : !image)}
          className="w-full mt-4 bg-[#128C7E] disabled:opacity-40 text-white font-bold py-3 rounded-xl"
        >
          {posting ? 'جارٍ النشر...' : 'نشر الحالة'}
        </button>
      </Sheet>
    </div>
  );
}
