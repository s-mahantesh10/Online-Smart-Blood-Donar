const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const { getJwtSecret } = require('../middleware/authMiddleware');

let ioInstance = null;

function initSocket(httpServer) {
  ioInstance = new Server(httpServer, {
    cors: {
      origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
      methods: ['GET', 'POST', 'PATCH', 'PUT']
    }
  });

  ioInstance.use((socket, next) => {
    const token =
      socket.handshake.auth?.token ||
      (socket.handshake.headers?.authorization || '').replace(/^Bearer\s+/i, '');

    if (!token) {
      return next(new Error('Authentication required for real-time notifications'));
    }

    try {
      const decoded = jwt.verify(token, getJwtSecret());
      socket.user = decoded;
      return next();
    } catch {
      return next(new Error('Invalid authentication token'));
    }
  });

  ioInstance.on('connection', (socket) => {
    const { userId, role } = socket.user;
    socket.join(`user:${userId}`);
    if (role) {
      socket.join(`role:${role}`);
    }

    socket.on('request:subscribe', (requestId) => {
      if (requestId) {
        socket.join(`request:${Number(requestId)}`);
      }
    });

    socket.on('request:unsubscribe', (requestId) => {
      if (requestId) {
        socket.leave(`request:${Number(requestId)}`);
      }
    });
  });

  return ioInstance;
}

function getIo() {
  return ioInstance;
}

function emitToUser(userId, event, payload) {
  if (ioInstance && userId) {
    ioInstance.to(`user:${userId}`).emit(event, payload);
  }
}

function emitToRole(role, event, payload) {
  if (ioInstance && role) {
    ioInstance.to(`role:${role}`).emit(event, payload);
  }
}

function emitToRequest(requestId, event, payload) {
  if (ioInstance && requestId) {
    ioInstance.to(`request:${Number(requestId)}`).emit(event, payload);
  }
}

module.exports = {
  initSocket,
  getIo,
  emitToUser,
  emitToRole,
  emitToRequest
};
