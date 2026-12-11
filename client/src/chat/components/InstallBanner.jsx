import { Download, X } from 'lucide-react';
import { useChat } from '../ChatContext';

export default function InstallBanner() {
  const { installPrompt, installApp, installDismissed, dismissInstall, isStandalone } = useChat();

  if (isStandalone || !installPrompt || installDismissed) return null;

  return (
    <div className="m-3 rounded-2xl bg-gradient-to-l from-[#075E54] to-[#128C7E] text-white p-3 flex items-center gap-3 shadow-lg">
      <img src="/icons/icon-192.png" alt="تواصل شات" className="w-11 h-11 rounded-xl shrink-0" />
      <div className="flex-1 min-w-0">
        <p className="font-bold text-sm">ثبّت تواصل شات على جوالك</p>
        <p className="text-[11px] text-white/75 mt-0.5">تطبيق سريع يعمل من الشاشة الرئيسية</p>
      </div>
      <button
        onClick={installApp}
        className="flex items-center gap-1 bg-white text-[#075E54] text-xs font-bold px-3 py-2 rounded-full shrink-0"
      >
        <Download className="w-3.5 h-3.5" />
        تثبيت
      </button>
      <button onClick={dismissInstall} className="text-white/60 hover:text-white shrink-0" aria-label="إغلاق">
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
