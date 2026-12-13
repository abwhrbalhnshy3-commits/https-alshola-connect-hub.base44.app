const prisma = require('./lib/prisma');
const { verify } = require('./lib/tokens');
const { messageView, publicUser, VOICE_BODY } = require('./lib/serialize');

const online = new Map();

function broadcastPresence(io) {
  io.emit('presence', { online: [...online.keys()] });
}

const mediaUrlOf = (value) =>
  typeof value === 'string' && value.startsWith('/api/media/') ? value.slice(0, 120) : null;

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
        if (!conversationId) return ack?.({ error: 'الرسالة فارغة' });

        const isVoice = payload?.type === 'voice';
        const body = isVoice ? VOICE_BODY : String(payload?.body || '').trim().slice(0, 4000);
        const mediaUrl = isVoice ? mediaUrlOf(payload?.mediaUrl) : null;
        if (isVoice && !mediaUrl) return ack?.({ error: 'تعذّر إرسال الرسالة الصوتية' });
        if (!isVoice && !body) return ack?.({ error: 'الرسالة فارغة' });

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
          data: {
            conversationId,
            senderId: socket.userId,
            body,
            type: isVoice ? 'voice' : 'text',
            mediaUrl,
            duration: isVoice ? Math.max(0, Math.min(600, Math.round(Number(payload?.duration) || 0))) : null,
            replyToId,
          },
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

    // ── إشارات المكالمات الصوتية والمرئية (WebRTC) ─────────────────
    const targetRoom = (value) => {
      const id = Number(value);
      return id && id !== socket.userId ? `user:${id}` : null;
    };

    socket.on('call:invite', async (payload) => {
      const room = targetRoom(payload?.to);
      if (!room) return;
      try {
        const caller = await prisma.user.findUnique({ where: { id: socket.userId } });
        if (!caller) return;
        io.to(room).emit('call:incoming', {
          callId: String(payload?.callId || ''),
          kind: payload?.kind === 'video' ? 'video' : 'audio',
          conversationId: payload?.conversationId ? Number(payload.conversationId) : null,
          offer: payload?.offer || null,
          from: publicUser(caller),
        });
      } catch (error) {
        // تجاهل الإشارة عند تعذّر قراءة بيانات المتصل
      }
    });

    socket.on('call:accept', (payload) => {
      const room = targetRoom(payload?.to);
      if (room) io.to(room).emit('call:accepted', { callId: String(payload?.callId || ''), answer: payload?.answer || null });
    });

    socket.on('call:reject', (payload) => {
      const room = targetRoom(payload?.to);
      if (room) io.to(room).emit('call:rejected', { callId: String(payload?.callId || ''), reason: payload?.reason || 'rejected' });
    });

    socket.on('call:end', (payload) => {
      const room = targetRoom(payload?.to);
      if (room) io.to(room).emit('call:ended', { callId: String(payload?.callId || '') });
    });

    socket.on('call:signal', (payload) => {
      const room = targetRoom(payload?.to);
      if (room) io.to(room).emit('call:signal', { callId: String(payload?.callId || ''), data: payload?.data || null });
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
