import { useChat } from '../../ChatContext';
import { SettingsGroup, SettingsHeader, SettingsToggle } from '../../components/SettingsUI';

const DEFAULTS = {
  lastSeen: true,
  profilePhoto: true,
  readReceipts: true,
  statuses: true,
};

export default function PrivacySettings() {
  const { prefs, updatePrefs } = useChat();
  const privacy = { ...DEFAULTS, ...(prefs.privacy || {}) };

  const set = (key, value) => {
    updatePrefs({ privacy: { ...privacy, [key]: value } });
  };

  return (
    <div className="min-h-[100dvh] pb-10 bg-[#f0f2f5] dark:bg-[#0b141a]">
      <SettingsHeader title="الخصوصية" />

      <div className="pt-4">
        <SettingsGroup title="من يرى معلوماتك">
          <SettingsToggle
            label="آخر ظهور"
            description="السماح للآخرين برؤية وقت آخر ظهور لك"
            checked={privacy.lastSeen}
            onChange={(v) => set('lastSeen', v)}
          />
          <SettingsToggle
            label="صورة الملف الشخصي"
            description="إظهار الأحرف الأولى من اسمك لجهات الاتصال"
            checked={privacy.profilePhoto}
            onChange={(v) => set('profilePhoto', v)}
          />
          <SettingsToggle
            label="علامات القراءة"
            description="عند إيقافها لن ترى علامات قراءة رسائلك"
            checked={privacy.readReceipts}
            onChange={(v) => set('readReceipts', v)}
          />
          <SettingsToggle
            label="تحديثات الحالة"
            description="السماح لجهات الاتصال برؤية حالاتك"
            checked={privacy.statuses}
            onChange={(v) => set('statuses', v)}
          />
        </SettingsGroup>

        <div className="mx-4 mt-2 rounded-xl bg-[#e7f5ea] dark:bg-wa-panel2 px-4 py-3">
          <p className="text-xs text-[#128C7E] dark:text-wa-green leading-relaxed">
            🔒 تُحفظ إعدادات الخصوصية على هذا الجهاز. حالة الحساب وجلسات الدخول محمية بتشفير كلمات المرور.
          </p>
        </div>
      </div>
    </div>
  );
}
