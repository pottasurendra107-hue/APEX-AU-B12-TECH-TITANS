import { Server } from 'socket.io';
import { env } from '../config/env.js';

let io = null;

export function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: env.clientOrigin,
      credentials: true,
    },
  });

  io.on('connection', (socket) => {
    socket.on('join:org', (organizationId) => {
      if (organizationId && typeof organizationId === 'string') {
        socket.join(`org:${organizationId}`);
      }
    });

    socket.on('leave:org', (organizationId) => {
      if (organizationId && typeof organizationId === 'string') {
        socket.leave(`org:${organizationId}`);
      }
    });
  });

  return io;
}

export function emitOrgEvent(organizationId, event, payload = {}) {
  if (!io || !organizationId) return;
  io.to(`org:${organizationId.toString()}`).emit(event, {
    organizationId: organizationId.toString(),
    timestamp: new Date().toISOString(),
    ...payload,
  });
}
