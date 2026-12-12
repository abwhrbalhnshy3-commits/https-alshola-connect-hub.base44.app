import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ChatProvider } from './ChatContext';
import BottomTabs from './components/BottomTabs';
import IncomingCall from './components/IncomingCall';

// تحميل الصفحات عند الحاجة فقط يقلّل حجم البداية ويسرّع فتح التطبيق على الأجهزة الضعيفة.
const Chats = lazy(() => import('./pages/Chats'));
const ChatRoom = lazy(() => import('./pages/ChatRoom'));
const Status = lazy(() => import('./pages/Status'));
const StatusViewer = lazy(() => import('./pages/StatusViewer'));
const Calls = lazy(() => import('./pages/Calls'));
const CallScreen = lazy(() => import('./pages/CallScreen'));
const NewChat = lazy(() => import('./pages/NewChat'));
const ContactsSync = lazy(() => import('./pages/ContactsSync'));
const Follow = lazy(() => import('./pages/Follow'));
const Settings = lazy(() => import('./pages/Settings'));
const AccountSettings = lazy(() => import('./pages/settings/Account'));
const PrivacySettings = lazy(() => import('./pages/settings/Privacy'));
const NotificationsSettings = lazy(() => import('./pages/settings/Notifications'));
const AppearanceSettings = lazy(() => import('./pages/settings/Appearance'));
const StorageSettings = lazy(() => import('./pages/settings/Storage'));
const LanguageSettings = lazy(() => import('./pages/settings/Language'));
const About = lazy(() => import('./pages/settings/About'));

const TAB_ROUTES = ['/chats', '/status', '/calls', '/settings'];

function PageLoader() {
  return (
    <div className="flex items-center justify-center h-[60vh]">
      <div className="w-8 h-8 border-4 border-[#128C7E] border-t-transparent rounded-full animate-spin" />
    </div>
  );
}

export default function ChatApp() {
  const location = useLocation();

  return (
    <ChatProvider>
      <div className="mx-auto max-w-[480px] min-h-[100dvh] bg-[#f0f2f5] dark:bg-[#0b141a] shadow-2xl relative overflow-x-hidden">
        <Suspense fallback={<PageLoader />}>
          <Routes>
            <Route path="/" element={<Navigate to="/chats" replace />} />
            <Route path="/chats" element={<Chats />} />
            <Route path="/chat/:id" element={<ChatRoom />} />
            <Route path="/status" element={<Status />} />
            <Route path="/status/:userId" element={<StatusViewer />} />
            <Route path="/calls" element={<Calls />} />
            <Route path="/call/:userId" element={<CallScreen />} />
            <Route path="/new-chat" element={<NewChat />} />
            <Route path="/sync-contacts" element={<ContactsSync />} />
            <Route path="/follow" element={<Follow />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/settings/account" element={<AccountSettings />} />
            <Route path="/settings/privacy" element={<PrivacySettings />} />
            <Route path="/settings/notifications" element={<NotificationsSettings />} />
            <Route path="/settings/appearance" element={<AppearanceSettings />} />
            <Route path="/settings/storage" element={<StorageSettings />} />
            <Route path="/settings/language" element={<LanguageSettings />} />
            <Route path="/settings/about" element={<About />} />
            <Route path="*" element={<Navigate to="/chats" replace />} />
          </Routes>
        </Suspense>
        {TAB_ROUTES.includes(location.pathname) && <BottomTabs />}
        <IncomingCall />
      </div>
    </ChatProvider>
  );
}
