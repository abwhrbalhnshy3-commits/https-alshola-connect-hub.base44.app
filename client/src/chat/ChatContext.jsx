import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api from '../api';
import { useAuth } from '../context/AuthContext';
import { totalUnread } from './utils';

const ChatContext = createContext(null);

const readPrefs = () => {
  try {
    return JSON.parse(localStorage.getItem('tawasul-prefs')) || {};
  } catch {
    return {};
  }
};

export function ChatProvider({ children }) {
  const { user } = useAuth();
  const [conversations, setConversations] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [statuses, setStatuses] = useState([]);
  const [calls, setCalls] = useState([]);
  const [incomingCall, setIncomingCall] = useState(null);
  const [loading, setLoading] = useState(true);
  const [installPrompt, setInstallPrompt] = useState(null);
  const [isStandalone, setIsStandalone] = useState(false);
  const [installDismissed, setInstallDismissed] = useState(
    localStorage.getItem('tawasul-install-dismissed') === '1'
  );
  const [theme, setThemeState] = useState(localStorage.getItem('tawasul-theme') || 'light');
  const [prefs, setPrefs] = useState(readPrefs);

  const refreshConversations = useCallback(async () => {
    try {
      const res = await api.get('/chat/conversations');
      setConversations(res.data.conversations);
    } catch {
      /* offline or expired session */
    }
  }, []);

  const refreshContacts = useCallback(async () => {
    try {
      const res = await api.get('/chat/contacts');
      setContacts(res.data.contacts);
    } catch {
      /* ignore */
    }
  }, []);

  const refreshStatuses = useCallback(async () => {
    try {
      const res = await api.get('/chat/statuses');
      setStatuses(res.data.statuses);
    } catch {
      /* ignore */
    }
  }, []);

  const refreshCalls = useCallback(async () => {
    try {
      const res = await api.get('/calls');
      setCalls(res.data.calls);
    } catch {
      /* ignore */
    }
  }, []);

  // استطلاع المكالمات الواردة لعرض شاشة الرد في أي صفحة من التطبيق.
  useEffect(() => {
    if (!user) return undefined;
    let active = true;

    const checkIncoming = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const res = await api.get('/calls/incoming');
        if (!active) return;
        setIncomingCall(res.data.call || null);
      } catch {
        /* ignore */
      }
    };

    checkIncoming();
    const timer = setInterval(checkIncoming, 4000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [user]);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return undefined;
    }

    let active = true;
    setLoading(true);
    Promise.all([refreshConversations(), refreshContacts(), refreshStatuses(), refreshCalls()]).finally(() => {
      if (active) setLoading(false);
    });

    // لا نستطلع الخادم والتطبيق في الخلفية: يوفّر البطارية والبيانات على الجوال.
    const conversationsTimer = setInterval(() => {
      if (document.visibilityState === 'visible') refreshConversations();
    }, 6000);
    const secondaryTimer = setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      refreshStatuses();
      refreshCalls();
    }, 20000);

    return () => {
      active = false;
      clearInterval(conversationsTimer);
      clearInterval(secondaryTimer);
    };
  }, [user, refreshConversations, refreshContacts, refreshStatuses, refreshCalls]);

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const resolved = theme === 'system' ? (media.matches ? 'dark' : 'light') : theme;
      document.documentElement.classList.toggle('dark', resolved === 'dark');
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', resolved === 'dark' ? '#111B21' : '#075E54');
    };
    apply();
    media.addEventListener?.('change', apply);
    return () => media.removeEventListener?.('change', apply);
  }, [theme]);

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
    setIsStandalone(Boolean(standalone));

    const handlePrompt = (event) => {
      event.preventDefault();
      setInstallPrompt(event);
    };
    const handleInstalled = () => {
      setIsStandalone(true);
      setInstallPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handlePrompt);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handlePrompt);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  const setTheme = useCallback((value) => {
    localStorage.setItem('tawasul-theme', value);
    setThemeState(value);
  }, []);

  const updatePrefs = useCallback((patch) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      localStorage.setItem('tawasul-prefs', JSON.stringify(next));
      return next;
    });
  }, []);

  const installApp = useCallback(async () => {
    if (!installPrompt) return false;
    installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setInstallPrompt(null);
      setIsStandalone(true);
      return true;
    }
    return false;
  }, [installPrompt]);

  const dismissInstall = useCallback(() => {
    localStorage.setItem('tawasul-install-dismissed', '1');
    setInstallDismissed(true);
  }, []);

  const markRead = useCallback(
    async (conversationId) => {
      setConversations((prev) =>
        prev.map((c) => (c.id === conversationId ? { ...c, unread: 0 } : c))
      );
      try {
        await api.post(`/chat/conversations/${conversationId}/read`);
      } catch {
        /* ignore */
      }
    },
    []
  );

  const createDirect = useCallback(async (userId) => {
    const res = await api.post('/chat/conversations', { userId });
    await refreshConversations();
    return res.data.conversation;
  }, [refreshConversations]);

  const createGroup = useCallback(async (name, userIds) => {
    const res = await api.post('/chat/conversations/group', { name, userIds });
    await refreshConversations();
    return res.data.conversation;
  }, [refreshConversations]);

  const updateConversation = useCallback(
    async (conversationId, patch) => {
      setConversations((prev) =>
        prev.map((c) => (c.id === conversationId ? { ...c, ...patch } : c))
      );
      try {
        await api.patch(`/chat/conversations/${conversationId}`, patch);
      } catch {
        /* ignore */
      }
    },
    []
  );

  const deleteConversation = useCallback(
    async (conversationId) => {
      setConversations((prev) => prev.filter((c) => c.id !== conversationId));
      try {
        await api.delete(`/chat/conversations/${conversationId}`);
      } catch {
        /* ignore */
      }
    },
    []
  );

  const unread = useMemo(() => totalUnread(conversations), [conversations]);

  const value = {
    user,
    conversations,
    contacts,
    statuses,
    calls,
    incomingCall,
    clearIncomingCall: () => setIncomingCall(null),
    loading,
    unread,
    refreshConversations,
    refreshStatuses,
    refreshCalls,
    markRead,
    createDirect,
    createGroup,
    updateConversation,
    deleteConversation,
    theme,
    setTheme,
    prefs,
    updatePrefs,
    installPrompt,
    isStandalone,
    installApp,
    installDismissed,
    dismissInstall,
  };

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}

export const useChat = () => useContext(ChatContext);
