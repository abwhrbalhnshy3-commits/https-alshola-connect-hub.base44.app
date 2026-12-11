import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import Navbar from './components/Navbar';
import BottomNav from './components/BottomNav';
import OfflineBanner from './components/OfflineBanner';
import Login from './pages/Login';

// الصفحات الثقيلة تُحمّل عند فتحها فقط لبداية أسرع.
const Feed = lazy(() => import('./pages/Feed'));
const Register = lazy(() => import('./pages/Register'));
const Profile = lazy(() => import('./pages/Profile'));
const Search = lazy(() => import('./pages/Search'));
const EditProfile = lazy(() => import('./pages/EditProfile'));
const ChatApp = lazy(() => import('./chat/ChatApp'));

function LoadingScreen() {
  return (
    <div className="flex items-center justify-center h-screen bg-slate-100 dark:bg-[#0b141a]">
      <div className="w-10 h-10 border-4 border-brand-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );
}

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

function AppShell() {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <LoadingScreen />;

  const path = location.pathname;
  const isSocial =
    path === '/feed' ||
    path === '/search' ||
    path === '/edit-profile' ||
    path.startsWith('/profile/');

  return (
    <>
      <OfflineBanner />
      {user && isSocial && <Navbar />}
      <main className={user && isSocial ? 'pb-20 min-h-screen' : 'min-h-screen'}>
        <Suspense fallback={<LoadingScreen />}>
          <Routes>
            <Route path="/login" element={user ? <Navigate to="/chats" replace /> : <Login />} />
            <Route path="/register" element={user ? <Navigate to="/chats" replace /> : <Register />} />
            <Route path="/feed" element={<ProtectedRoute><Feed /></ProtectedRoute>} />
            <Route path="/search" element={<ProtectedRoute><Search /></ProtectedRoute>} />
            <Route path="/edit-profile" element={<ProtectedRoute><EditProfile /></ProtectedRoute>} />
            <Route path="/profile/:id" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
            <Route path="/*" element={<ProtectedRoute><ChatApp /></ProtectedRoute>} />
          </Routes>
        </Suspense>
      </main>
      {user && isSocial && <BottomNav />}
    </>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <BrowserRouter>
          <AppShell />
        </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
  );
}
