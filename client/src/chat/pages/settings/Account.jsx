import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../../api';
import { useAuth } from '../../../context/AuthContext';
import { useToast } from '../../../context/ToastContext';
import Avatar from '../../components/Avatar';
import { SettingsGroup, SettingsHeader, SettingsItem } from '../../components/SettingsUI';

export default function AccountSettings() {
  const { user, updateUser } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [name, setName] = useState(user?.name || '');
  const [about, setAbout] = useState(user?.about || '');
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!name.trim()) {
      toast('الاسم لا يمكن أن يكون فارغاً', 'error');
      return;
    }
    setSaving(true);
    try {
      const res = await api.put('/users/profile', { name: name.trim(), about: about.trim() });
      updateUser(res.data.user);
      toast('تم حفظ التغييرات');
      navigate('/settings');
    } catch {
      toast('تعذر حفظ التغييرات', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-[100dvh] pb-10 bg-[#f0f2f5] dark:bg-[#0b141a]">
      <SettingsHeader title="الحساب" />

      <div className="flex flex-col items-center py-6">
        <Avatar name={name || user?.name} size="xl" />
        <p className="mt-3 font-bold text-lg text-slate-800 dark:text-wa-ink">{name || user?.name}</p>
        <p className="text-xs text-slate-400 mt-0.5">@{user?.username}</p>
      </div>

      <div className="px-3 space-y-4">
        <div className="bg-white dark:bg-wa-panel2 rounded-2xl p-4 shadow-sm space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1.5">الاسم</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-black/5 dark:bg-white/5 rounded-xl px-3 py-2.5 text-sm text-slate-800 dark:text-wa-ink outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1.5">النبذة</label>
            <input
              value={about}
              onChange={(e) => setAbout(e.target.value)}
              placeholder="متاح"
              className="w-full bg-black/5 dark:bg-white/5 rounded-xl px-3 py-2.5 text-sm text-slate-800 dark:text-wa-ink placeholder-slate-400 outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1.5">البريد الإلكتروني</label>
            <p className="text-sm text-slate-500 dark:text-slate-400 bg-black/5 dark:bg-white/5 rounded-xl px-3 py-2.5">
              {user?.email}
            </p>
          </div>
        </div>

        <button
          onClick={save}
          disabled={saving}
          className="w-full bg-[#128C7E] disabled:opacity-50 text-white font-bold py-3 rounded-xl shadow-sm"
        >
          {saving ? 'جارٍ الحفظ...' : 'حفظ التغييرات'}
        </button>

        <SettingsGroup title="معلومات الحساب">
          <SettingsItem label="اسم المستخدم" value={`@${user?.username}`} onClick={() => {}} />
          <SettingsItem label="تاريخ الانضمام" value={user?.createdAt ? new Date(user.createdAt).toLocaleDateString('ar') : '—'} onClick={() => {}} />
        </SettingsGroup>
      </div>
    </div>
  );
}
