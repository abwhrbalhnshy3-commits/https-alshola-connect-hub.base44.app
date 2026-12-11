import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api';
import { connectSocket } from '../lib/socket';

const TOKEN_KEY = 'qurb.token';
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(!localStorage.getItem(TOKEN_KEY));
  const [socket, setSocket] = useState(null);

  useEffect(() => {
    if (!token) {
      setUser(null);
      setReady(true);
      return undefined;
    }

    let alive = true;
    api('/api/auth/me', { token })
      .then((data) => alive && setUser(data.user))
      .catch(() => {
        if (!alive) return;
        localStorage.removeItem(TOKEN_KEY);
        setToken(null);
      })
      .finally(() => alive && setReady(true));

    return () => {
      alive = false;
    };
  }, [token]);

  useEffect(() => {
    if (!token) {
      setSocket(null);
      return undefined;
    }

    const instance = connectSocket(token);
    setSocket(instance);
    return () => {
      instance.disconnect();
      setSocket(null);
    };
  }, [token]);

  const startSession = useCallback((data) => {
    localStorage.setItem(TOKEN_KEY, data.token);
    setToken(data.token);
    setUser(data.user);
    setReady(true);
  }, []);

  const login = useCallback(
    async (identifier, password) => startSession(await api('/api/auth/login', { method: 'POST', body: { identifier, password } })),
    [startSession]
  );

  const register = useCallback(
    async (payload) => startSession(await api('/api/auth/register', { method: 'POST', body: payload })),
    [startSession]
  );

  const loginWithGoogle = useCallback(
    async (credential) => startSession(await api('/api/auth/google', { method: 'POST', body: { credential } })),
    [startSession]
  );

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setUser(null);
  }, []);

  const patchUser = useCallback(
    async (payload) => {
      const data = await api('/api/auth/me', { method: 'PATCH', body: payload, token });
      setUser(data.user);
      return data.user;
    },
    [token]
  );

  const value = useMemo(
    () => ({ token, user, ready, socket, login, register, loginWithGoogle, logout, patchUser }),
    [token, user, ready, socket, login, register, loginWithGoogle, logout, patchUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
