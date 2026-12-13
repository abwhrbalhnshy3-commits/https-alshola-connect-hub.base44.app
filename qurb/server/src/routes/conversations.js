const express = require('express');
const prisma = require('../lib/prisma');
const auth = require('../middleware/auth');
const { publicUser, messageView } = require('../lib/serialize');

const router = express.Router();
router.use(auth);

const loadConversation = (id) =>
  prisma.conversation.findUnique({
    where: { id },
    include: {
      members: { include: { user: true } },
      messages: { orderBy: { createdAt: 'desc' }, take: 1, include: { replyTo: true } },
    },
  });

const isMember = (conversation, userId) => conversation.members.some((member) => member.userId === userId);

async function conversationView(conversation, meId) {
  const me = conversation.members.find((member) => member.userId === meId);
  const other = conversation.members.find((member) => member.userId !== meId);
  const last = conversation.messages[0];
  const unread = await prisma.message.count({
    where: {
      conversationId: conversation.id,
      senderId: { not: meId },
      createdAt: { gt: me ? me.lastReadAt : new Date(0) },
    },
  });

  return {
    id: conversation.id,
    user: other ? publicUser(other.user) : null,
    lastMessage: last ? messageView(last) : null,
    unread,
    updatedAt: last ? last.createdAt : conversation.updatedAt,
  };
}

router.get('/', async (req, res) => {
  const memberships = await prisma.conversationMember.findMany({
    where: { userId: req.user.id },
    select: { conversationId: true },
  });

  const conversations = await Promise.all(
    memberships.map(async (membership) => {
      const conversation = await loadConversation(membership.conversationId);
      return conversation ? conversationView(conversation, req.user.id) : null;
    })
  );

  return res.json(
    conversations
      .filter(Boolean)
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
  );
});

router.post('/', async (req, res) => {
  const otherId = Number(req.body.userId);
  if (!otherId || otherId === req.user.id) return res.status(400).json({ error: 'اختر مستخدماً صالحاً' });

  const other = await prisma.user.findUnique({ where: { id: otherId } });
  if (!other) return res.status(404).json({ error: 'المستخدم غير موجود' });

  let conversation = await prisma.conversation.findFirst({
    where: {
      AND: [{ members: { some: { userId: req.user.id } } }, { members: { some: { userId: otherId } } }],
      members: { every: { userId: { in: [req.user.id, otherId] } } },
    },
    include: { members: true },
  });

  if (!conversation) {
    conversation = await prisma.conversation.create({
      data: { members: { create: [{ userId: req.user.id }, { userId: otherId }] } },
      include: { members: true },
    });
  }

  const full = await loadConversation(conversation.id);
  const view = await conversationView(full, req.user.id);

  const io = req.app.get('io');
  if (io) {
    io.in(`user:${req.user.id}`).socketsJoin(`conv:${conversation.id}`);
    io.in(`user:${otherId}`).socketsJoin(`conv:${conversation.id}`);
    io.to(`user:${otherId}`).emit('conversation:new', { conversationId: conversation.id });
  }

  return res.json(view);
});

router.get('/:id', async (req, res) => {
  const conversation = await loadConversation(Number(req.params.id));
  if (!conversation || !isMember(conversation, req.user.id)) {
    return res.status(404).json({ error: 'المحادثة غير موجودة' });
  }
  return res.json(await conversationView(conversation, req.user.id));
});

router.get('/:id/messages', async (req, res) => {
  const id = Number(req.params.id);
  const conversation = await loadConversation(id);
  if (!conversation || !isMember(conversation, req.user.id)) {
    return res.status(404).json({ error: 'المحادثة غير موجودة' });
  }

  const before = req.query.before ? Number(req.query.before) : null;
  const messages = await prisma.message.findMany({
    where: { conversationId: id, ...(before ? { id: { lt: before } } : {}) },
    orderBy: { id: 'desc' },
    take: 40,
    include: { replyTo: true },
  });

  return res.json(messages.reverse().map(messageView));
});

router.post('/:id/messages', async (req, res) => {
  const id = Number(req.params.id);
  const isVoice = req.body.type === 'voice';
  const mediaUrl =
    isVoice && typeof req.body.mediaUrl === 'string' && req.body.mediaUrl.startsWith('/api/media/')
      ? req.body.mediaUrl.slice(0, 120)
      : null;
  const body = isVoice ? '🎤 رسالة صوتية' : String(req.body.body || '').trim().slice(0, 4000);
  if (isVoice && !mediaUrl) return res.status(400).json({ error: 'تعذّر إرسال الرسالة الصوتية' });
  if (!isVoice && !body) return res.status(400).json({ error: 'الرسالة فارغة' });

  const conversation = await loadConversation(id);
  if (!conversation || !isMember(conversation, req.user.id)) {
    return res.status(404).json({ error: 'المحادثة غير موجودة' });
  }

  const replyToId = req.body.replyToId ? Number(req.body.replyToId) : null;
  let replyTarget = null;
  if (replyToId) {
    replyTarget = await prisma.message.findUnique({ where: { id: replyToId } });
    if (!replyTarget || replyTarget.conversationId !== id) {
      return res.status(400).json({ error: 'الرسالة المردود عليها غير متاحة' });
    }
  }

  const message = await prisma.message.create({
    data: {
      conversationId: id,
      senderId: req.user.id,
      body,
      type: isVoice ? 'voice' : 'text',
      mediaUrl,
      duration: isVoice ? Math.max(0, Math.min(600, Math.round(Number(req.body.duration) || 0))) : null,
      replyToId: replyTarget ? replyTarget.id : null,
    },
    include: { replyTo: true },
  });
  await prisma.conversation.update({ where: { id }, data: { updatedAt: new Date() } });

  const view = messageView(message);
  req.app.get('io')?.to(`conv:${id}`).emit('message:new', view);
  return res.json(view);
});

router.post('/:id/read', async (req, res) => {
  const id = Number(req.params.id);
  const conversation = await loadConversation(id);
  if (!conversation || !isMember(conversation, req.user.id)) {
    return res.status(404).json({ error: 'المحادثة غير موجودة' });
  }

  const now = new Date();
  await prisma.conversationMember.update({
    where: { conversationId_userId: { conversationId: id, userId: req.user.id } },
    data: { lastReadAt: now },
  });

  if (req.user.readReceipts) {
    await prisma.message.updateMany({
      where: { conversationId: id, senderId: { not: req.user.id }, readAt: null },
      data: { readAt: now },
    });

    req.app.get('io')?.to(`conv:${id}`).emit('conversation:read', {
      conversationId: id,
      userId: req.user.id,
      readAt: now,
    });
  }

  return res.json({ ok: true });
});

router.delete('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const conversation = await loadConversation(id);
  if (!conversation || !isMember(conversation, req.user.id)) {
    return res.status(404).json({ error: 'المحادثة غير موجودة' });
  }

  await prisma.conversation.delete({ where: { id } });

  const io = req.app.get('io');
  if (io) {
    io.to(`conv:${id}`).emit('conversation:deleted', { conversationId: id });
    io.in(`conv:${id}`).socketsLeave(`conv:${id}`);
  }

  return res.json({ ok: true });
});

router.delete('/:id/messages/:messageId', async (req, res) => {
  const conversationId = Number(req.params.id);
  const message = await prisma.message.findUnique({ where: { id: Number(req.params.messageId) } });
  if (!message || message.conversationId !== conversationId) {
    return res.status(404).json({ error: 'الرسالة غير موجودة' });
  }
  if (message.senderId !== req.user.id) {
    return res.status(403).json({ error: 'يمكنك حذف رسائلك فقط' });
  }

  await prisma.message.delete({ where: { id: message.id } });
  req.app.get('io')?.to(`conv:${conversationId}`).emit('message:deleted', {
    conversationId,
    messageId: message.id,
  });

  return res.json({ ok: true });
});

module.exports = router;
