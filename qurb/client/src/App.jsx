import { Navigate, Route, Routes } from 'react-router-dom';
import LogoMark from './components/LogoMark';
import { useAuth } from './context/AuthContext';
import Auth from './pages/Auth';
import Chats from './pages/Chats';
import ChatRoom from './pages/ChatRoom';
import NewChat from './pages/NewChat';
import Profile from './pages/Profile';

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
          <Routes>
            <Route path="/" element={<Chats />} />
            <Route path="/chat/:id" element={<ChatRoom />} />
            <Route path="/new" element={<NewChat />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        )}
      </div>
    </div>
  );
}
