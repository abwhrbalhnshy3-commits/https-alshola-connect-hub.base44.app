import { useNavigate } from 'react-router-dom';
import {
  Bell,
  ChevronLeft,
  Database,
  Download,
  Globe,
  Info,
  Lock,
  LogOut,
  Moon,
  Palette,
  Sparkles,
  User,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useChat } from '../ChatContext';
import Avatar from '../components/Avatar';
import { SettingsGroup, SettingsItem, SettingsToggle } from '../components/SettingsUI';

export default function Settings() {
  const { user, logout } = useAuth();
  const { theme, setTheme, installPrompt, installApp, isStandalone } = useChat();
  const { toast } = useToast();
  const navigate = useNavigate();

  const handleInstall = async () => {
    if (isStandalone) {
      toast('التطبيق مثبّت بالفعل على جهازك', 'info');
      return;
    }
    if (installPrompt) {
      const accepted = await installApp();
      if (accepted) toast('تم تثبيت تواصل شات بنجاح');
      return;
    }
    toast('افتح التطبيق في Chrome على أندرويد ثم اختر «تثبيت التطبيق» من القائمة', 'info');
  };

  const handleLogout = () => {
    if (!window.confirm('تسجيل الخروج من تواصل شات؟')) return;
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-[100dvh] pb-24 bg-[#f0f2f5] dark:bg-[#0b141a]">
      <header className="bg-gradient-to-l from-[#075E54] to-[#128C7E] dark:from-wa-panel2 dark:to-wa-panel2 text-white px-4 pt-4 pb-12 shadow-md">
        <h1 className="text-xl font-bold">الإعدادات</h1>
      </header>

      <div className="-mt-8 px-3">
        <button
          onClick={() => navigate('/settings/account')}
          className="w-full bg-white dark:bg-wa-panel2 rounded-2xl p-4 flex items-center gap-3 text-right shadow-sm"
        >
          <Avatar name={user?.name} size="lg" />
          <span className="flex-1 min-w-0">
            <span className="block font-bold text-lg text-slate-800 dark:text-wa-ink truncate">{user?.name}</span>
            <span className="block text-sm text-slate-400 truncate mt-0.5">{user?.about || 'متاح'}</span>
            <span className="block text-xs text-[#128C7E] dark:text-wa-green mt-1">@{user?.username}</span>
          </span>
          <ChevronLeft className="w-5 h-5 text-slate-300 shrink-0" />
        </button>
      </div>

      <div className="mt-5">
        <SettingsGroup>
          <SettingsItem icon={User} label="الحساب" description="الاسم، النبذة، البريد الإلكتروني" onClick={() => navigate('/settings/account')} />
          <SettingsItem icon={Lock} label="الخصوصية" description="آخر ظهور، علامات القراءة، الحالات" onClick={() => navigate('/settings/privacy')} />
          <SettingsItem icon={Bell} label="الإشعارات" description="الرسائل، المجموعات، المكالمات" onClick={() => navigate('/settings/notifications')} />
          <SettingsItem
            icon={Palette}
            label="المظهر"
            description="الوضع الداكن، خلفية المحادثات"
            value={theme === 'dark' ? 'داكن' : theme === 'system' ? 'النظام' : 'فاتح'}
            onClick={() => navigate('/settings/appearance')}
          />
          <SettingsItem icon={Database} label="التخزين والبيانات" description="إدارة ذاكرة التخزين المؤقت" onClick={() => navigate('/settings/storage')} />
          <SettingsItem icon={Globe} label="اللغة" value="العربية" onClick={() => navigate('/settings/language')} />
        </SettingsGroup>

        <div className="mx-3 mb-4 bg-white dark:bg-wa-panel2 rounded-2xl overflow-hidden shadow-sm">
          <SettingsToggle
            label="الوضع الداكن"
            description="تبديل سريع بين المظهر الفاتح والداكن"
            checked={theme === 'dark'}
            onChange={(value) => setTheme(value ? 'dark' : 'light')}
          />
        </div>

        <SettingsGroup>
          <SettingsItem
            icon={Download}
            label="تثبيت التطبيق"
            description={isStandalone ? 'التطبيق مثبّت على جهازك' : 'أضف تواصل شات إلى الشاشة الرئيسية'}
            value={isStandalone ? 'مثبّت' : undefined}
            onClick={handleInstall}
          />
          <SettingsItem icon={UserPlus} label="المتابعة" description="المتابعون، من تتابع، ورد المتابعة" onClick={() => navigate('/follow')} />
          <SettingsItem icon={Sparkles} label="المنصة الاجتماعية" description="المنشورات والأصدقاء" onClick={() => navigate('/feed')} />
          <SettingsItem icon={Info} label="حول تواصل شات" value="1.0.0" onClick={() => navigate('/settings/about')} />
        </SettingsGroup>

        <SettingsGroup>
          <SettingsItem icon={LogOut} label="تسجيل الخروج" onClick={handleLogout} danger />
        </SettingsGroup>

        <div className="flex flex-col items-center gap-1 py-4 text-center">
          <div className="flex items-center gap-1 text-[11px] text-slate-400">
            <Moon className="w-3 h-3" />
            تواصل شات — الإصدار 1.0.0
          </div>
          <p className="text-[10px] text-slate-300 dark:text-slate-600">صُنع بحب 💚</p>
        </div>
      </div>
    </div>
  );
}
