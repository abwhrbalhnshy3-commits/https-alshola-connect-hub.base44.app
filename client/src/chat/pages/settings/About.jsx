import { Camera, Lock, MessageSquare, Moon, Phone, Users } from 'lucide-react';
import { SettingsHeader } from '../../components/SettingsUI';

const FEATURES = [
  { icon: MessageSquare, title: 'محادثات فورية', text: 'رسائل نصية وصور مع علامات القراءة والبحث' },
  { icon: Camera, title: 'حالات 24 ساعة', text: 'شارك تحديثات نصية وصور تختفي تلقائياً' },
  { icon: Phone, title: 'مكالمات صوتية وفيديو', text: 'سجل مكالمات كامل مع مدة كل مكالمة' },
  { icon: Users, title: 'مجموعات', text: 'أنشئ مجموعات وأضف أصدقاءك بسهولة' },
  { icon: Moon, title: 'وضع داكن', text: 'مظهر مريح للعين مع خلفيات محادثات متعددة' },
  { icon: Lock, title: 'خصوصية أولاً', text: 'تحكم في آخر ظهور وعلامات القراءة والحالات' },
];

export default function About() {
  return (
    <div className="min-h-[100dvh] pb-10 bg-[#f0f2f5] dark:bg-[#0b141a]">
      <SettingsHeader title="حول تواصل شات" />

      <div className="flex flex-col items-center py-8 px-6 text-center">
        <img src="/icons/icon-192.png" alt="تواصل شات" className="w-24 h-24 rounded-3xl shadow-lg" />
        <h2 className="mt-4 text-2xl font-bold text-slate-800 dark:text-wa-ink">تواصل شات</h2>
        <p className="text-xs text-slate-400 mt-1">الإصدار 1.0.0</p>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-4 leading-relaxed max-w-xs">
          تطبيق محادثات عربي سريع وآمن، يجمع الرسائل والحالات والمكالمات في مكان واحد — ويمكن تثبيته على جوالك
          كتطبيق مستقل.
        </p>
      </div>

      <div className="px-3">
        <div className="bg-white dark:bg-wa-panel2 rounded-2xl shadow-sm divide-y divide-black/5 dark:divide-white/5">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <div key={title} className="flex items-start gap-3 px-4 py-3.5">
              <span className="w-9 h-9 rounded-full bg-[#e7f5ea] dark:bg-wa-green/10 text-[#128C7E] dark:text-wa-green flex items-center justify-center shrink-0">
                <Icon className="w-[18px] h-[18px]" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-800 dark:text-wa-ink">{title}</p>
                <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">{text}</p>
              </div>
            </div>
          ))}
        </div>

        <p className="text-center text-[11px] text-slate-400 mt-6">صُنع بحب 💚 — تواصل شات 2026</p>
      </div>
    </div>
  );
}
