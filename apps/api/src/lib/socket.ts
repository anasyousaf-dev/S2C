import type { Server as HttpServer } from 'node:http';
import { Server as SocketServer } from 'socket.io';
import { config } from '../config';
import { verifyAccessToken } from './auth';

let ioInstance: SocketServer | null = null;

export function attachSocketServer(httpServer: HttpServer): SocketServer {
  const io = new SocketServer(httpServer, {
    cors: {
      origin: (origin, cb) => {
        if (!origin) return cb(null, true);
        if (
          config.corsOrigins.includes('*') ||
          config.corsOrigins.includes(origin) ||
          origin.startsWith('http://localhost:') ||
          origin.startsWith('http://127.0.0.1:')
        ) {
          return cb(null, true);
        }
        return cb(null, false);
      },
      credentials: true,
    },
  });

  io.use((socket, next) => {
    try {
      const token =
        (socket.handshake.auth?.token as string | undefined) ||
        (typeof socket.handshake.headers.authorization === 'string'
          ? socket.handshake.headers.authorization.replace(/^Bearer\s+/i, '')
          : '');
      if (!token) {
        next(new Error('Unauthorized'));
        return;
      }
      const decoded = verifyAccessToken(token);
      socket.data.userId = decoded.sub;
      socket.data.role = decoded.role;
      next();
    } catch {
      next(new Error('Unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    const userId = socket.data.userId as string;
    const role = socket.data.role as string;
    socket.join(`user:${userId}`);
    socket.join(`role:${role}`);
  });

  ioInstance = io;
  return io;
}

export function getIO(): SocketServer | null {
  return ioInstance;
}

export function emitToUser(userId: string, event: string, payload: unknown) {
  ioInstance?.to(`user:${userId}`).emit(event, payload);
}

export function emitToAdmins(event: string, payload: unknown) {
  ioInstance?.to('role:ADMIN').emit(event, payload);
}

export function emitBatchOffer(riderId: string, payload: unknown) {
  emitToUser(riderId, 'batch:offer', payload);
}

export function emitBatchUpdated(
  sellerId: string,
  riderId: string | null | undefined,
  payload: unknown,
) {
  emitToUser(sellerId, 'batch:updated', payload);
  if (riderId) emitToUser(riderId, 'batch:updated', payload);
  emitToAdmins('batch:updated', payload);
}

export function emitStopUpdated(
  sellerId: string,
  riderId: string | null | undefined,
  payload: unknown,
) {
  emitToUser(sellerId, 'stop:updated', payload);
  if (riderId) emitToUser(riderId, 'stop:updated', payload);
  emitToAdmins('stop:updated', payload);
}

export function emitOrderUpdated(sellerId: string, payload: unknown) {
  emitToUser(sellerId, 'order:updated', payload);
  emitToAdmins('order:updated', payload);
}

export function emitWalletUpdated(userId: string, payload: unknown) {
  emitToUser(userId, 'wallet:updated', payload);
  emitToAdmins('wallet:updated', { userId, ...(payload as Record<string, unknown>) });
}

export function emitNotificationNew(userId: string, payload: unknown) {
  emitToUser(userId, 'notification:new', payload);
}

export function emitAccountUpdated(userId: string, payload: unknown) {
  emitToUser(userId, 'account:updated', payload);
  emitToAdmins('account:updated', { userId, ...(payload as Record<string, unknown>) });
}

export function emitRiderLocation(riderId: string, payload: unknown) {
  emitToAdmins('rider:location', { riderId, ...(payload as Record<string, unknown>) });
}
