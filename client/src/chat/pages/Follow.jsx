import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, ChevronLeft, Loader2, Smartphone, UserPlus, Users } from 'lucide-react';
import api from '../../api';
import { useToast } from '../../context/ToastContext';
import Avatar from '../components/Avatar';
import { SettingsHeader } from '../components/SettingsUI';

const TABS = [
  { key: 'followers', label: 'المتابعون' },
  { key: 'following', label: 'أتابع' },
  { key: 'suggestions', label: 'اقتراحات' },
];

const EMPTY = {
  followers: 'لا يوجد متابعون بعد — شارك حسابك ليبدأ الناس بمتابعتك',
  following: 'لا تتابع أحداً بعد — ابدأ من تبويب الاقتراحات',
  suggestions: 'لا توجد اقتراحات جديدة حالياً',
};

export default function Follow() {
  const [data, setData] = useState({
    followers: [],
    following: [],
    suggestions: [],
    counts: { followers: 0, following: 0 },
  });
  const [tab, setTab] = useState('followers');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const { toast } = useToast();
  const navigate = useNavigate();

  const load = useCallback(async () => {
    try {
      const res = await api.get('/users/me/follow');
      setData(res.data);
    } catch {
      /* يبقى آخر ما تم تحميله */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const toggleFollow = async (person) => {
    if (busyId) return;
    setBusyId(person.id);
    try {
      const res = await api.post(`/users/${person.id}/follow`);
      const following = res.data.following;

      setData((prev) => {
        const patch = (list) =>
          list.map((u) => (u.id === person.id ? { ...u, isFollowing: following } : u));

        const followers = patch(prev.followers);
        const followingList = following
          ? prev.following.some((u) => u.id === person.id)
            ? patch(prev.following)
            : [{ ...person, isFollowing: true }, ...prev.following]
          : prev.following.filter((u) => u.id !== person.id);
        const suggestions = following
          ? prev.suggestions.filter((u) => u.id !== person.id)
          : patch(prev.suggestions);

        return {
          ...prev,
          followers,
          following: followingList,
          suggestions,
          counts: { ...prev.counts, following: followingList.length },
        };
      });

      if (following) {
        toast(person.followsYou ? `تم رد المتابعة إلى ${person.name}` : `تتابع الآن ${person.name}`);
      } else {
        toast(`ألغيت متابعة ${person.name}`, 'info');
      }
    } catch (err) {
      toast(err?.response?.data?.error || 'تعذر تنفيذ المتابعة', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const list = data[tab] || [];

  return (
    <div className="min-h-[100dvh] pb-8 bg-[#f0f2f5] dark:bg-[#0b141a]">
      <SettingsHeader title="المتابعة" />

      <div className="px-3 pt-3">
        <div className="bg-white dark:bg-wa-panel2 rounded-2xl shadow-sm p-4 flex items-center justify-around">
          <div className="text-center">
            <p className="text-xl font-bold text-slate-800 dark:text-wa-ink">{data.counts.followers}</p>
            <p className="text-xs text-slate-400">متابع</p>
          </div>
          <div className="w-px h-10 bg-black/5 dark:bg-white/10" />
          <div className="text-center">
            <p className="text-xl font-bold text-slate-800 dark:text-wa-ink">{data.counts.following}</p>
            <p className="text-xs text-slate-400">يتابع</p>
          </div>
        </div>

        <button
          onClick={() => navigate('/sync-contacts')}
          className="mt-3 w-full flex items-center gap-3 bg-white dark:bg-wa-panel2 rounded-2xl shadow-sm px-4 py-3 text-right"
        >
          <span className="w-9 h-9 rounded-full bg-[#128C7E]/10 text-[#128C7E] dark:text-wa-green flex items-center justify-center shrink-0">
            <Smartphone className="w-4 h-4" />
          </span>
          <span className="flex-1 min-w-0">
            <span className="block text-sm font-semibold text-slate-800 dark:text-wa-ink">
              اقتراحات من جهات اتصال هاتفك
            </span>
            <span className="block text-[11px] text-slate-400">زامن دفتر هاتفك واعثر على أصدقائك لمتابعتهم</span>
          </span>
          <ChevronLeft className="w-4 h-4 text-slate-400" />
        </button>

        <div className="mt-3 bg-white dark:bg-wa-panel2 rounded-2xl shadow-sm p-1 flex gap-1">
          {TABS.map(({ key, label }) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`flex-1 py-2 rounded-xl text-sm font-medium transition-colors ${
                tab === key
                  ? 'bg-[#128C7E] text-white'
                  : 'text-slate-500 dark:text-slate-400 hover:bg-black/[0.03] dark:hover:bg-white/[0.05]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="mt-3 bg-white dark:bg-wa-panel2 rounded-2xl shadow-sm divide-y divide-black/5 dark:divide-white/5 overflow-hidden">
          {loading && (
            <div className="flex items-center justify-center py-10 text-slate-400">
              <Loader2 className="w-5 h-5 animate-spin" />
            </div>
          )}

          {!loading && list.length === 0 && (
            <div className="text-center py-12 px-6 text-slate-400">
              <Users className="w-9 h-9 mx-auto mb-2 opacity-30" />
              <p className="text-sm leading-relaxed">{EMPTY[tab]}</p>
            </div>
          )}

          {!loading &&
            list.map((person) => (
              <FollowRow
                key={person.id}
                person={person}
                busy={busyId === person.id}
                onToggle={() => toggleFollow(person)}
              />
            ))}
        </div>
      </div>
    </div>
  );
}

function FollowRow({ person, busy, onToggle }) {
  const label = person.isFollowing ? 'متابَع' : person.followsYou ? 'رد المتابعة' : 'متابعة';

  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <Avatar name={person.name} size="sm" />
      <div className="flex-1 min-w-0">
        <p className="font-semibold text-sm text-slate-800 dark:text-wa-ink truncate">{person.name}</p>
        <p className="text-xs text-slate-400 truncate">
          @{person.username}
          {person.followsYou && !person.isFollowing && (
            <span className="mr-1 text-[#128C7E] dark:text-wa-green">• يتابعك</span>
          )}
        </p>
      </div>
      <button
        onClick={onToggle}
        disabled={busy}
        className={`flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors disabled:opacity-60 ${
          person.isFollowing
            ? 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300'
            : person.followsYou
              ? 'bg-[#128C7E] text-white hover:bg-[#075E54]'
              : 'bg-[#25D366]/15 text-[#128C7E] dark:text-wa-green hover:bg-[#25D366]/25'
        }`}
      >
        {busy ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : person.isFollowing ? (
          <Check className="w-3.5 h-3.5" />
        ) : (
          <UserPlus className="w-3.5 h-3.5" />
        )}
        {label}
      </button>
    </div>
  );
}
