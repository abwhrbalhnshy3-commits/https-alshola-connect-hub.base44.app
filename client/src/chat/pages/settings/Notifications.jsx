import { useChat } from '../../ChatContext';
import { SettingsGroup, SettingsHeader, SettingsToggle } from '../../components/SettingsUI';

const DEFAULTS = {
  messages: true,
  groups: true,
  statuses: true,
  calls: true,
  sounds: true,
  vibration: true,
};

export default function NotificationsSettings() {
  const { prefs, updatePrefs } = useChat();
  const notifications = { ...DEFAULTS, ...(prefs.notifications || {}) };

  const set = (key, value) => {
    updatePrefs({ notifications: { ...notifications, [key]: value } });
  };

  return (
    <div className="min-h-[100dvh] pb-10 bg-[#f0f2f5] dark:bg-[#0b141a]">
      <SettingsHeader title="الإشعارات" />

      <div className="pt-4">
        <SettingsGroup title="إشعارات الرسائل">
          <SettingsToggle
            label="الرسائل"
            description="إشعار عند وصول رسالة جديدة"
            checked={notifications.messages}
            onChange={(v) => set('messages', v)}
          />
          <SettingsToggle
            label="المجموعات"
            description="إشعارات رسائل المجموعات"
            checked={notifications.groups}
            onChange={(v) => set('groups', v)}
          />
          <SettingsToggle
            label="تحديثات الحالة"
            description="إشعار عند نشر حالة جديدة"
            checked={notifications.statuses}
            onChange={(v) => set('statuses', v)}
          />
          <SettingsToggle
            label="المكالمات"
            description="إشعار بالمكالمات الواردة والفائتة"
            checked={notifications.calls}
            onChange={(v) => set('calls', v)}
          />
        </SettingsGroup>

        <SettingsGroup title="التنبيهات">
          <SettingsToggle
            label="نغمات الإشعار"
            description="تشغيل صوت عند وصول إشعار"
            checked={notifications.sounds}
            onChange={(v) => set('sounds', v)}
          />
          <SettingsToggle
            label="الاهتزاز"
            description="اهتزاز الجهاز عند وصول إشعار"
            checked={notifications.vibration}
            onChange={(v) => set('vibration', v)}
          />
        </SettingsGroup>

        <p className="mx-4 text-xs text-slate-400 leading-relaxed">
          تُحفظ تفضيلات الإشعارات على هذا الجهاز. يمكنك التحكم بإشعارات المتصفح من إعدادات النظام أيضاً.
        </p>
      </div>
    </div>
  );
}
