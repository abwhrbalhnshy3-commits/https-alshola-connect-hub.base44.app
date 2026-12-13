import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

// يعرض إشعاراً بنظام التشغيل عند وصول رسالة والتطبيق في الخلفية أو في محادثة أخرى
export default function NotificationBridge() {
  const { socket, user } = useAuth();
  const location = useLocation();

  useEffect(() => {
    if (!socket || !user) return undefined;

    const onMessage = (message) => {
      if (!message || message.senderId === user.id) return;
      if (localStorage.getItem('qurb.notify') !== '1') return;
      if (document.visibilityState === 'visible' && location.pathname === `/chat/${message.conversationId}`) return;
      if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;

      try {
        const note = new Notification('قُرب — رسالة جديدة', {
          body: message.body,
          tag: `qurb-conv-${message.conversationId}`,
          icon: '/icon.svg',
        });
        note.onclick = () => {
          window.focus();
          note.close();
        };
      } catch (error) {
        // بعض المتصفحات تمنع الإشعارات داخل الصفحة
      }
    };

    socket.on('message:new', onMessage);
    return () => socket.off('message:new', onMessage);
  }, [socket, user, location.pathname]);

  return null;
}
