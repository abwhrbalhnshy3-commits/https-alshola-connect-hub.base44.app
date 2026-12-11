import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ChatProvider } from './ChatContext';
import BottomTabs from './components/BottomTabs';
import Chats from './pages/Chats';
import ChatRoom from './pages/ChatRoom';
import Status from './pages/Status';
import StatusViewer from './pages/StatusViewer';
import Calls from './pages/Calls';
import CallScreen from './pages/CallScreen';
import NewChat from './pages/NewChat';
import Settings from './pages/Settings';
import AccountSettings from './pages/settings/Account';
import PrivacySettings from './pages/settings/Privacy';
import NotificationsSettings from './pages/settings/Notifications';
import AppearanceSettings from './pages/settings/Appearance';
import StorageSettings from './pages/settings/Storage';
import LanguageSettings from './pages/settings/Language';
import About from './pages/settings/About';

const TAB_ROUTES = ['/chats', '/status', '/calls', '/settings'];

export default function ChatApp() {
  const location = useLocation();

  return (
    <ChatProvider>
      <div className="mx-auto max-w-[480px] min-h-[100dvh] bg-[#f0f2f5] dark:bg-[#0b141a] shadow-2xl relative overflow-x-hidden">
        <Routes>
          <Route path="/" element={<Navigate to="/chats" replace />} />
          <Route path="/chats" element={<Chats />} />
          <Route path="/chat/:id" element={<ChatRoom />} />
          <Route path="/status" element={<Status />} />
          <Route path="/status/:userId" element={<StatusViewer />} />
          <Route path="/calls" element={<Calls />} />
          <Route path="/call/:userId" element={<CallScreen />} />
          <Route path="/new-chat" element={<NewChat />} />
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
        {TAB_ROUTES.includes(location.pathname) && <BottomTabs />}
      </div>
    </ChatProvider>
  );
}
