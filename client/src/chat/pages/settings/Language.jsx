import { Check, Globe } from 'lucide-react';
import { SettingsHeader } from '../../components/SettingsUI';

export default function LanguageSettings() {
  return (
    <div className="min-h-[100dvh] pb-10 bg-[#f0f2f5] dark:bg-[#0b141a]">
      <SettingsHeader title="اللغة" />

      <div className="px-3 pt-4">
        <div className="bg-white dark:bg-wa-panel2 rounded-2xl shadow-sm overflow-hidden">
          <div className="flex items-center gap-3 px-4 py-4">
            <span className="w-9 h-9 rounded-full bg-[#e7f5ea] dark:bg-wa-green/10 text-[#128C7E] dark:text-wa-green flex items-center justify-center">
              <Globe className="w-[18px] h-[18px]" />
            </span>
            <div className="flex-1">
              <p className="text-[15px] font-semibold text-slate-800 dark:text-wa-ink">العربية</p>
              <p className="text-xs text-slate-400 mt-0.5">اللغة الافتراضية للتطبيق</p>
            </div>
            <span className="w-6 h-6 rounded-full bg-[#128C7E] text-white flex items-center justify-center">
              <Check className="w-3.5 h-3.5" />
            </span>
          </div>
        </div>

        <p className="mx-4 mt-4 text-xs text-slate-400 leading-relaxed">
          واجهة تواصل شات مصممة بالكامل بالعربية مع دعم اتجاه النص من اليمين إلى اليسار. المزيد من اللغات قريباً.
        </p>
      </div>
    </div>
  );
}
