import { createContext, useContext, useState, useEffect } from 'react';
import api from '../api';
import { clearCache, clearCachedUser, clearOutbox, readCachedUser, writeCachedUser } from '../offline';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      setLoading(false);
      return;
    }

    // نفتح التطبيق فوراً ببيانات المستخدم المحفوظة حتى لو كان الإنترنت مقطوعاً.
    const cached = readCachedUser();
    if (cached) {
      setUser(cached);
      setLoading(false);
    }

    api
      .get('/auth/me')
      .then((res) => {
        // إذا تغيّر الحساب على هذا الجهاز نمحو بيانات الحساب السابق المحفوظة.
        if (cached && cached.id !== res.data.user.id) clearCache();
        setUser(res.data.user);
        writeCachedUser(res.data.user);
      })
      // لا نحذف الجلسة عند انقطاع الشبكة، فقط عندما يرفض الخادم الرمز.
      .catch((err) => {
        if (err?.response) {
          localStorage.removeItem('token');
          clearCachedUser();
          clearCache();
          clearOutbox();
          setUser(null);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const login = (token, userData) => {
    const cached = readCachedUser();
    if (cached && cached.id !== userData.id) clearCache();
    localStorage.setItem('token', token);
    writeCachedUser(userData);
    setUser(userData);
  };

  const updateUser = (userData) => {
    writeCachedUser(userData);
    setUser(userData);
  };

  const logout = () => {
    localStorage.removeItem('token');
    clearCachedUser();
    clearCache();
    clearOutbox();
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, updateUser, loading }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
