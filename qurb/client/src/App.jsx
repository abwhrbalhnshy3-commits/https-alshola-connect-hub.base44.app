import { Navigate, Route, Routes } from 'react-router-dom';
import LogoMark from './components/LogoMark';
import NotificationBridge from './components/NotificationBridge';
import TabsLayout from './components/TabsLayout';
import { CallProvider } from './context/CallContext';
import { useAuth } from './context/AuthContext';
import Assistant from './pages/Assistant';
import Auth from './pages/Auth';
import ChatRoom from './pages/ChatRoom';
import Chats from './pages/Chats';
import Contacts from './pages/Contacts';
import NewChat from './pages/NewChat';
import Profile from './pages/Profile';
import Settings from './pages/Settings';
import Status from './pages/Status';
import UserProfile from './pages/UserProfile';

export default function App() {
  const { ready, token } = useAuth();

  return (
    <div className="min-h-[100dvh] bg-ink-950">
      <div className="relative mx-auto flex min-h-[100dvh] w-full max-w-[480px] flex-col bg-ink-900 shadow-2xl shadow-black/70 sm:border-x sm:border-white/5">
        {!ready ? (
          <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-4">
            <LogoMark size={64} />
            <p className="animate-pulse text-sm text-slate-500">قُرب...</p>
          </div>
        ) : !token ? (
          <Auth />
        ) : (
          <CallProvider>
            <NotificationBridge />
            <Routes>
              <Route element={<TabsLayout />}>
                <Route path="/" element={<Chats />} />
                <Route path="/status" element={<Status />} />
                <Route path="/assistant" element={<Assistant />} />
                <Route path="/contacts" element={<Contacts />} />
                <Route path="/profile" element={<Profile />} />
              </Route>
              <Route path="/chat/:id" element={<ChatRoom />} />
              <Route path="/user/:id" element={<UserProfile />} />
              <Route path="/new" element={<NewChat />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </CallProvider>
        )}
      </div>
    </div>
  );
}
