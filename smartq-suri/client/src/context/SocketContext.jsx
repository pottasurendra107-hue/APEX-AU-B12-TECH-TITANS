import { createContext, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';

const SocketContext = createContext(null);

export function SocketProvider({ children }) {
  const [socket, setSocket] = useState(null);

  useEffect(() => {
    const url = import.meta.env.VITE_SOCKET_URL || undefined;
    const s = io(url, {
      transports: ['websocket', 'polling'],
      autoConnect: true,
    });
    setSocket(s);
    return () => {
      s.disconnect();
    };
  }, []);

  return <SocketContext.Provider value={socket}>{children}</SocketContext.Provider>;
}

export function useOrgSocket(organizationId, onEvent) {
  const socket = useContext(SocketContext);

  useEffect(() => {
    if (!socket || !organizationId) return undefined;
    socket.emit('join:org', organizationId);

    const handler = (payload) => {
      onEvent?.(payload);
    };

    socket.on('queue:updated', handler);
    socket.on('appointment:updated', handler);
    socket.on('counter:updated', handler);

    return () => {
      socket.emit('leave:org', organizationId);
      socket.off('queue:updated', handler);
      socket.off('appointment:updated', handler);
      socket.off('counter:updated', handler);
    };
  }, [socket, organizationId, onEvent]);
}
