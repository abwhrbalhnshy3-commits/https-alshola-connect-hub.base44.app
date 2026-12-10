import { useEffect, useState } from 'react';

export function usePresence(socket) {
  const [online, setOnline] = useState([]);

  useEffect(() => {
    if (!socket) return undefined;
    const onPresence = (payload) => setOnline(payload?.online || []);
    socket.on('presence', onPresence);
    return () => socket.off('presence', onPresence);
  }, [socket]);

  return online;
}
