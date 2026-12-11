import { useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import TabBar from './TabBar';
import { useAuth } from '../context/AuthContext';

export default function TabsLayout() {
  const { socket, user } = useAuth();

  useEffect(() => {
    if (!socket) return undefined;

    const onMessage = (message) => {
      if (message.senderId === user?.id) return;
      if (localStorage.getItem('qurb.notify') !== '1') return;
      if (!document.hidden) return;
      if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
      new Notification('رسالة جديدة في قُرب', { body: message.body.slice(0, 90), tag: `qurb-${message.id}` });
    };

    socket.on('message:new', onMessage);
    return () => socket.off('message:new', onMessage);
  }, [socket, user?.id]);

  return (
    <div className="flex min-h-[100dvh] flex-col">
      <div className="flex flex-1 flex-col">
        <Outlet />
      </div>
      <TabBar />
    </div>
  );
}
