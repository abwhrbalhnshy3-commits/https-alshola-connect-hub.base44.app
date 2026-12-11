import { Camera, MessageSquare, Phone, Trash2, Users } from 'lucide-react';
import { useToast } from '../../../context/ToastContext';
import { useChat } from '../../ChatContext';
import { SettingsHeader } from '../../components/SettingsUI';

export default function StorageSettings() {
  const { conversations, statuses, calls, contacts } = useChat();
  const { toast } = useToast();

  const messageCount = conversations.filter((c) => c.lastMessage).length;

  const clearCache = async () => {
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((key) => caches.delete(key)));
    }
    toast('تم مسح ذاكرة التخزين المؤقت');
  };

  const stats = [
    { icon: MessageSquare, label: 'المحادثات', value: conversations.length },
    { icon: Camera, label: 'الحالات النشطة', value: statuses.length },
    { icon: Phone, label: 'سجل المكالمات', value: calls.length },
    { icon: Users, label: 'جهات الاتصال', value: contacts.length },
  ];

  return (
    <div className="min-h-[100dvh] pb-10 bg-[#f0f2f5] dark:bg-[#0b141a]">
      <SettingsHeader title="التخزين والبيانات" />

      <div className="px-3 pt-4">
        <div className="bg-white dark:bg-wa-panel2 rounded-2xl shadow-sm divide-y divide-black/5 dark:divide-white/5">
          {stats.map(({ icon: Icon, label, value }) => (
            <div key={label} className="flex items-center gap-3 px-4 py-3.5">
              <span className="w-9 h-9 rounded-full bg-[#e7f5ea] dark:bg-wa-green/10 text-[#128C7E] dark:text-wa-green flex items-center justify-center">
                <Icon className="w-[18px] h-[18px]" />
              </span>
              <span className="flex-1 text-[15px] font-medium text-slate-800 dark:text-wa-ink">{label}</span>
              <span className="text-sm text-slate-400">{value}</span>
            </div>
          ))}
        </div>

        <div className="mt-4 bg-white dark:bg-wa-panel2 rounded-2xl shadow-sm p-4">
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            تُحفظ محادثاتك ورسائلك على خادم التطبيق لتتمكن من الوصول إليها من أي جهاز.
            {messageCount > 0 && ` لديك ${messageCount} محادثة نشطة.`}
          </p>
        </div>

        <button
          onClick={clearCache}
          className="w-full mt-4 bg-white dark:bg-wa-panel2 rounded-2xl shadow-sm p-4 flex items-center gap-3 text-right"
        >
          <span className="w-9 h-9 rounded-full bg-rose-50 dark:bg-rose-500/10 text-rose-500 flex items-center justify-center">
            <Trash2 className="w-[18px] h-[18px]" />
          </span>
          <span className="flex-1">
            <span className="block text-[15px] font-medium text-slate-800 dark:text-wa-ink">مسح ذاكرة التخزين المؤقت</span>
            <span className="block text-xs text-slate-400 mt-0.5">لا يحذف رسائلك أو محادثاتك</span>
          </span>
        </button>
      </div>
    </div>
  );
}
