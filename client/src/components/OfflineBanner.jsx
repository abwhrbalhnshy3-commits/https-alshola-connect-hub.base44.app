import { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

// شريط يظهر عند انقطاع الإنترنت ليطمئن المستخدم أن البيانات المعروضة محفوظة على جهازه.
export default function OfflineBanner() {
  const [offline, setOffline] = useState(() => (typeof navigator === 'undefined' ? false : !navigator.onLine));

  useEffect(() => {
    const goOnline = () => setOffline(false);
    const goOffline = () => setOffline(true);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  if (!offline) return null;

  return (
    <div className="fixed top-0 inset-x-0 z-[95] bg-amber-500 text-white text-[11px] font-semibold text-center py-1.5 flex items-center justify-center gap-1.5 shadow-md">
      <WifiOff className="w-3.5 h-3.5" />
      أنت غير متصل — يتم عرض البيانات المحفوظة على جهازك
    </div>
  );
}
