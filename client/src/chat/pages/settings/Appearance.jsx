import { Check, Moon, Smartphone, Sun } from 'lucide-react';
import { useChat } from '../../ChatContext';
import { SettingsHeader } from '../../components/SettingsUI';

const THEMES = [
  { key: 'light', label: 'فاتح', icon: Sun },
  { key: 'dark', label: 'داكن', icon: Moon },
  { key: 'system', label: 'حسب النظام', icon: Smartphone },
];

const WALLPAPERS = [
  { key: 'default', label: 'الافتراضي', className: 'bg-[#efeae2]', dot: '#128C7E' },
  { key: 'green', label: 'أخضر', className: 'bg-[#e7f5ea]', dot: '#25D366' },
  { key: 'plain', label: 'بسيط', className: 'bg-[#f4f4f4]', dot: '#94a3b8' },
];

export default function AppearanceSettings() {
  const { theme, setTheme, prefs, updatePrefs } = useChat();
  const wallpaper = prefs.wallpaper || 'default';

  return (
    <div className="min-h-[100dvh] pb-10 bg-[#f0f2f5] dark:bg-[#0b141a]">
      <SettingsHeader title="المظهر" />

      <div className="px-4 pt-5">
        <p className="text-xs font-semibold text-slate-400 mb-2">وضع العرض</p>
        <div className="grid grid-cols-3 gap-2">
          {THEMES.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => setTheme(key)}
              className={`flex flex-col items-center gap-2 py-4 rounded-2xl border-2 transition-colors ${
                theme === key
                  ? 'border-[#128C7E] bg-[#e7f5ea] dark:bg-wa-green/10 text-[#128C7E] dark:text-wa-green'
                  : 'border-transparent bg-white dark:bg-wa-panel2 text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-6 h-6" />
              <span className="text-xs font-semibold">{label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="px-4 pt-6">
        <p className="text-xs font-semibold text-slate-400 mb-2">خلفية المحادثات</p>
        <div className="grid grid-cols-3 gap-2">
          {WALLPAPERS.map(({ key, label, className, dot }) => (
            <button
              key={key}
              onClick={() => updatePrefs({ wallpaper: key })}
              className={`relative rounded-2xl overflow-hidden border-2 transition-colors ${className} ${
                wallpaper === key ? 'border-[#128C7E]' : 'border-transparent'
              }`}
            >
              <span className="block h-20" />
              <span className="absolute inset-x-0 bottom-0 bg-white/85 dark:bg-black/40 py-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-200 flex items-center justify-center gap-1">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: dot }} />
                {label}
              </span>
              {wallpaper === key && (
                <span className="absolute top-1.5 left-1.5 w-5 h-5 rounded-full bg-[#128C7E] text-white flex items-center justify-center">
                  <Check className="w-3 h-3" />
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      <div className="px-4 pt-6">
        <div className="rounded-2xl bg-white dark:bg-wa-panel2 p-4 shadow-sm">
          <p className="text-xs font-semibold text-slate-400 mb-2">معاينة</p>
          <div className={`chat-wallpaper wallpaper-${wallpaper} rounded-xl p-3 space-y-2`}>
            <div className="flex justify-start">
              <div className="bg-white dark:bg-wa-panel2 rounded-xl px-3 py-2 text-xs text-slate-600 dark:text-wa-ink shadow-sm">
                أهلاً! كيف حالك؟ 👋
              </div>
            </div>
            <div className="flex justify-end">
              <div className="bg-wa-bubble dark:bg-[#005c4b] rounded-xl px-3 py-2 text-xs text-slate-700 dark:text-wa-ink shadow-sm">
                بخير الحمد لله، وأنت؟
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
