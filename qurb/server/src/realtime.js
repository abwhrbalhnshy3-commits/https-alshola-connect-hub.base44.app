const prisma = require('./lib/prisma');
const { verify } = require('./lib/tokens');
const { messageView } = require('./lib/serialize');

const online = new Map();

function broadcastPresence(io) {
  io.emit('presence', { online: [...online.keys()] });
}

function initRealtime(io) {
  io.use(async (socket, next) => {
    try {
      const { id } = verify(socket.handshake.auth?.token);
      const user = await prisma.user.findUnique({ where: { id } });
      if (!user) return next(new Error('unauthorized'));
      socket.userId = user.id;
      return next();
    } catch (error) {
      return next(new Error('unauthorized'));
    }
  });

  io.on('connection', async (socket) => {
    const sockets = online.get(socket.userId) || new Set();
    sockets.add(socket.id);
    online.set(socket.userId, sockets);

    const memberships = await prisma.conversationMember.findMany({
      where: { userId: socket.userId },
      select: { conversationId: true },
    });
    memberships.forEach((membership) => socket.join(`conv:${membership.conversationId}`));
    socket.join(`user:${socket.userId}`);

    broadcastPresence(io);

    socket.on('conversation:join', (conversationId) => {
      socket.join(`conv:${Number(conversationId)}`);
    });

    socket.on('typing', ({ conversationId, typing }) => {
      socket.to(`conv:${Number(conversationId)}`).emit('typing', {
        conversationId: Number(conversationId),
        userId: socket.userId,
        typing: Boolean(typing),
      });
    });

    socket.on('message:send', async (payload, ack) => {
      try {
        const conversationId = Number(payload?.conversationId);
        const body = String(payload?.body || '').trim().slice(0, 4000);
        if (!conversationId || !body) return ack?.({ error: 'الرسالة فارغة' });

        const member = await prisma.conversationMember.findUnique({
          where: { conversationId_userId: { conversationId, userId: socket.userId } },
        });
        if (!member) return ack?.({ error: 'المحادثة غير متاحة' });

        let replyToId = payload?.replyToId ? Number(payload.replyToId) : null;
        if (replyToId) {
          const target = await prisma.message.findUnique({ where: { id: replyToId } });
          if (!target || target.conversationId !== conversationId) replyToId = null;
        }

        const message = await prisma.message.create({
          data: { conversationId, senderId: socket.userId, body, replyToId },
          include: { replyTo: true },
        });
        await prisma.conversation.update({ where: { id: conversationId }, data: { updatedAt: new Date() } });

        const view = messageView(message);
        io.to(`conv:${conversationId}`).emit('message:new', view);
        return ack?.({ message: view });
      } catch (error) {
        return ack?.({ error: 'تعذّر إرسال الرسالة' });
      }
    });

    socket.on('disconnect', () => {
      const sockets = online.get(socket.userId);
      if (sockets) {
        sockets.delete(socket.id);
        if (!sockets.size) {
          online.delete(socket.userId);
          prisma.user
            .update({ where: { id: socket.userId }, data: { lastSeen: new Date() } })
            .catch(() => {});
        }
      }
      broadcastPresence(io);
    });
  });
}

module.exports = { initRealtime, online };
