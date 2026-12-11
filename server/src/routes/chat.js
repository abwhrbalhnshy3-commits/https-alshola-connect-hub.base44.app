const express = require('express');
const { PrismaClient } = require('@prisma/client');
const auth = require('../middleware/auth');

const router = express.Router();
const prisma = new PrismaClient();

const userSelect = {
  id: true,
  name: true,
  username: true,
  avatar: true,
  about: true,
  lastSeen: true,
};

async function getMembership(conversationId, userId) {
  return prisma.conversationMember.findUnique({
    where: { conversationId_userId: { conversationId, userId } },
  });
}

function shapeConversation(membership, userId, unread) {
  const conv = membership.conversation;
  const members = conv.members.map((m) => m.user);
  const other = conv.isGroup ? null : members.find((m) => m.id !== userId) || null;
  const lastMessage = conv.messages[0] || null;

  return {
    id: conv.id,
    isGroup: conv.isGroup,
    name: conv.isGroup ? conv.name : other?.name || 'محادثة',
    avatar: conv.isGroup ? conv.avatar : other?.avatar || '',
    other,
    members,
    lastMessage,
    unread,
    muted: membership.muted,
    pinned: membership.pinned,
    archived: membership.archived,
    updatedAt: lastMessage?.createdAt || conv.createdAt,
  };
}

router.get('/contacts', auth, async (req, res) => {
  const contacts = await prisma.user.findMany({
    where: { id: { not: req.userId } },
    select: userSelect,
    orderBy: { name: 'asc' },
  });
  res.json({ contacts });
});

router.get('/conversations', auth, async (req, res) => {
  const memberships = await prisma.conversationMember.findMany({
    where: { userId: req.userId },
    include: {
      conversation: {
        include: {
          members: { include: { user: { select: userSelect } } },
          messages: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            include: { sender: { select: userSelect } },
          },
        },
      },
    },
  });

  const conversations = await Promise.all(
    memberships.map(async (membership) => {
      const unread = await prisma.message.count({
        where: {
          conversationId: membership.conversationId,
          senderId: { not: req.userId },
          createdAt: { gt: membership.lastReadAt },
        },
      });
      return shapeConversation(membership, req.userId, unread);
    })
  );

  conversations.sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return new Date(b.updatedAt) - new Date(a.updatedAt);
  });

  res.json({ conversations });
});

router.post('/conversations', auth, async (req, res) => {
  const otherId = parseInt(req.body.userId);
  if (!otherId || otherId === req.userId) {
    return res.status(400).json({ error: 'مستخدم غير صالح' });
  }

  const existing = await prisma.conversation.findFirst({
    where: {
      isGroup: false,
      AND: [
        { members: { some: { userId: req.userId } } },
        { members: { some: { userId: otherId } } },
        { members: { every: { userId: { in: [req.userId, otherId] } } } },
      ],
    },
    include: { members: true },
  });

  let conversationId = existing?.id;

  if (!conversationId) {
    const created = await prisma.conversation.create({
      data: {
        members: {
          create: [{ userId: req.userId }, { userId: otherId }],
        },
      },
    });
    conversationId = created.id;
  }

  const membership = await prisma.conversationMember.findUnique({
    where: { conversationId_userId: { conversationId, userId: req.userId } },
    include: {
      conversation: {
        include: {
          members: { include: { user: { select: userSelect } } },
          messages: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            include: { sender: { select: userSelect } },
          },
        },
      },
    },
  });

  res.json({ conversation: shapeConversation(membership, req.userId, 0) });
});

router.post('/conversations/group', auth, async (req, res) => {
  const name = (req.body.name || '').trim();
  const userIds = Array.isArray(req.body.userIds)
    ? req.body.userIds.map((id) => parseInt(id)).filter((id) => id && id !== req.userId)
    : [];

  if (!name) return res.status(400).json({ error: 'اسم المجموعة مطلوب' });
  if (userIds.length < 1) return res.status(400).json({ error: 'اختر عضواً واحداً على الأقل' });

  const conversation = await prisma.conversation.create({
    data: {
      isGroup: true,
      name,
      members: {
        create: [req.userId, ...userIds].map((userId) => ({ userId })),
      },
    },
  });

  res.json({ conversation: { id: conversation.id } });
});

router.get('/conversations/:id/messages', auth, async (req, res) => {
  const conversationId = parseInt(req.params.id);
  const membership = await getMembership(conversationId, req.userId);
  if (!membership) return res.status(403).json({ error: 'ليس لديك وصول لهذه المحادثة' });

  const conversation = await prisma.conversation.findUnique({
    where: { id: conversationId },
    include: { members: { include: { user: { select: userSelect } } } },
  });

  const messages = await prisma.message.findMany({
    where: { conversationId },
    include: {
      sender: { select: userSelect },
      replyTo: { include: { sender: { select: userSelect } } },
    },
    orderBy: { createdAt: 'asc' },
    take: 300,
  });

  const otherMembership = conversation.isGroup
    ? null
    : conversation.members.find((m) => m.userId !== req.userId);

  res.json({
    conversation: {
      id: conversation.id,
      isGroup: conversation.isGroup,
      name: conversation.name,
      avatar: conversation.avatar,
      members: conversation.members.map((m) => m.user),
      otherLastReadAt: otherMembership?.lastReadAt || null,
    },
    messages,
  });
});

router.post('/conversations/:id/messages', auth, async (req, res) => {
  const conversationId = parseInt(req.params.id);
  const membership = await getMembership(conversationId, req.userId);
  if (!membership) return res.status(403).json({ error: 'ليس لديك وصول لهذه المحادثة' });

  const content = (req.body.content || '').trim();
  const type = req.body.type === 'image' ? 'image' : 'text';
  if (!content) return res.status(400).json({ error: 'لا يمكن إرسال رسالة فارغة' });
  if (type === 'text' && content.length > 4000) {
    return res.status(400).json({ error: 'الرسالة طويلة جداً' });
  }

  const replyToId = parseInt(req.body.replyToId) || null;
  if (replyToId) {
    const parent = await prisma.message.findFirst({ where: { id: replyToId, conversationId } });
    if (!parent) return res.status(400).json({ error: 'الرسالة التي ترد عليها غير موجودة' });
  }

  const message = await prisma.message.create({
    data: { conversationId, senderId: req.userId, content, type, replyToId },
    include: {
      sender: { select: userSelect },
      replyTo: { include: { sender: { select: userSelect } } },
    },
  });

  await prisma.conversationMember.update({
    where: { id: membership.id },
    data: { lastReadAt: new Date() },
  });
  await prisma.user.update({ where: { id: req.userId }, data: { lastSeen: new Date() } });

  res.json({ message });
});

router.delete('/messages/:id', auth, async (req, res) => {
  const message = await prisma.message.findUnique({
    where: { id: parseInt(req.params.id) },
  });
  if (!message) return res.status(404).json({ error: 'الرسالة غير موجودة' });
  if (message.senderId !== req.userId) {
    return res.status(403).json({ error: 'يمكنك حذف رسائلك فقط' });
  }
  await prisma.message.delete({ where: { id: message.id } });
  res.json({ success: true });
});

router.post('/conversations/:id/read', auth, async (req, res) => {
  const membership = await getMembership(parseInt(req.params.id), req.userId);
  if (!membership) return res.status(403).json({ error: 'ليس لديك وصول لهذه المحادثة' });

  await prisma.conversationMember.update({
    where: { id: membership.id },
    data: { lastReadAt: new Date() },
  });
  res.json({ success: true });
});

router.patch('/conversations/:id', auth, async (req, res) => {
  const membership = await getMembership(parseInt(req.params.id), req.userId);
  if (!membership) return res.status(403).json({ error: 'ليس لديك وصول لهذه المحادثة' });

  const data = {};
  if (typeof req.body.muted === 'boolean') data.muted = req.body.muted;
  if (typeof req.body.pinned === 'boolean') data.pinned = req.body.pinned;
  if (typeof req.body.archived === 'boolean') data.archived = req.body.archived;

  const updated = await prisma.conversationMember.update({
    where: { id: membership.id },
    data,
  });
  res.json({ muted: updated.muted, pinned: updated.pinned, archived: updated.archived });
});

router.delete('/conversations/:id', auth, async (req, res) => {
  const conversationId = parseInt(req.params.id);
  const membership = await getMembership(conversationId, req.userId);
  if (!membership) return res.status(403).json({ error: 'ليس لديك وصول لهذه المحادثة' });

  await prisma.conversationMember.delete({ where: { id: membership.id } });

  const remaining = await prisma.conversationMember.count({ where: { conversationId } });
  if (remaining === 0) {
    await prisma.conversation.delete({ where: { id: conversationId } });
  }

  res.json({ success: true });
});

router.get('/statuses', auth, async (req, res) => {
  const statuses = await prisma.status.findMany({
    where: { expiresAt: { gt: new Date() } },
    include: {
      user: { select: userSelect },
      views: { select: { userId: true } },
    },
    orderBy: { createdAt: 'asc' },
  });

  res.json({
    statuses: statuses.map((s) => ({
      id: s.id,
      content: s.content,
      type: s.type,
      background: s.background,
      createdAt: s.createdAt,
      expiresAt: s.expiresAt,
      user: s.user,
      viewCount: s.views.length,
      viewed: s.views.some((v) => v.userId === req.userId),
      isMine: s.userId === req.userId,
    })),
  });
});

router.post('/statuses', auth, async (req, res) => {
  const content = (req.body.content || '').trim();
  const type = req.body.type === 'image' ? 'image' : 'text';
  const background = req.body.background || '#128C7E';
  if (!content) return res.status(400).json({ error: 'اكتب نص الحالة أولاً' });
  if (type === 'text' && content.length > 300) {
    return res.status(400).json({ error: 'الحالة طويلة جداً' });
  }

  const status = await prisma.status.create({
    data: {
      userId: req.userId,
      content,
      type,
      background,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    },
  });
  res.json({ status });
});

router.post('/statuses/:id/view', auth, async (req, res) => {
  try {
    const statusId = parseInt(req.params.id);
    const status = await prisma.status.findUnique({ where: { id: statusId } });
    if (!status) return res.status(404).json({ error: 'الحالة غير موجودة' });

    await prisma.statusView.createMany({
      data: [{ statusId, userId: req.userId }],
      skipDuplicates: true,
    });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'تعذر تسجيل المشاهدة' });
  }
});

router.delete('/statuses/:id', auth, async (req, res) => {
  const status = await prisma.status.findUnique({ where: { id: parseInt(req.params.id) } });
  if (!status) return res.status(404).json({ error: 'الحالة غير موجودة' });
  if (status.userId !== req.userId) {
    return res.status(403).json({ error: 'يمكنك حذف حالاتك فقط' });
  }
  await prisma.status.delete({ where: { id: status.id } });
  res.json({ success: true });
});

router.get('/calls', auth, async (req, res) => {
  const calls = await prisma.call.findMany({
    where: { OR: [{ callerId: req.userId }, { calleeId: req.userId }] },
    include: {
      caller: { select: userSelect },
      callee: { select: userSelect },
    },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });

  res.json({
    calls: calls.map((call) => {
      const outgoing = call.callerId === req.userId;
      return {
        id: call.id,
        type: call.type,
        status: call.status,
        duration: call.duration,
        createdAt: call.createdAt,
        outgoing,
        user: outgoing ? call.callee : call.caller,
      };
    }),
  });
});

router.delete('/calls/:id', auth, async (req, res) => {
  const call = await prisma.call.findUnique({ where: { id: parseInt(req.params.id) } });
  if (!call) return res.status(404).json({ error: 'المكالمة غير موجودة' });
  if (call.callerId !== req.userId && call.calleeId !== req.userId) {
    return res.status(403).json({ error: 'لا يمكنك حذف هذه المكالمة' });
  }
  await prisma.call.delete({ where: { id: call.id } });
  res.json({ success: true });
});

router.post('/calls', auth, async (req, res) => {
  const calleeId = parseInt(req.body.calleeId);
  if (!calleeId || calleeId === req.userId) {
    return res.status(400).json({ error: 'مستخدم غير صالح' });
  }
  const callee = await prisma.user.findUnique({ where: { id: calleeId } });
  if (!callee) return res.status(404).json({ error: 'المستخدم غير موجود' });

  const call = await prisma.call.create({
    data: {
      callerId: req.userId,
      calleeId,
      type: req.body.type === 'video' ? 'video' : 'voice',
      status: req.body.status === 'missed' ? 'missed' : 'answered',
      duration: Math.max(0, parseInt(req.body.duration) || 0),
    },
  });
  res.json({ call });
});

module.exports = router;
