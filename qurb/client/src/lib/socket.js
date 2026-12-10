import { io } from 'socket.io-client';
import { getServerUrl } from './config';

export function connectSocket(token) {
  return io(getServerUrl() || undefined, {
    auth: { token },
    transports: ['websocket', 'polling'],
  });
}
