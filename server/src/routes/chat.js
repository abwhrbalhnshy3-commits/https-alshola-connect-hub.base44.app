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

// تفاعلات الرسائل تُرفق مع كل رسالة حتى تظهر فوراً لكل الأطراف.
const messageInclude = {
  sender: { select: userSelect },
  replyTo: { include: { sender: { select: userSelect } } },
  reactions: { select: { userId: true, emoji: true } },
};

// إخفاء آخر ظهور لمن أوقف خيار الخصوصية.
function hideLastSeen(user) {
  if (!user) return user;
  return user.showLastSeen === false ? { ...user, lastSeen: null } : user;
}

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
    select: { ...userSelect, showLastSeen: true },
    orderBy: { name: 'asc' },
  });
  res.json({ contacts: contacts.map(hideLastSeen) });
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
    include: {
      members: {
        include: { user: { select: { ...userSelect, showLastSeen: true, readReceipts: true } } },
      },
    },
  });

  const messages = await prisma.message.findMany({
    where: { conversationId },
    include: messageInclude,
    orderBy: { createdAt: 'asc' },
    take: 300,
  });

  const otherMembership = conversation.isGroup
    ? null
    : conversation.members.find((m) => m.userId !== req.userId);

  // من أوقف علامات القراءة لا تُكشف قراءته للطرف الآخر.
  const showReadReceipts = otherMembership?.user?.readReceipts !== false;

  // المكالمات متاحة فقط بين المتابعين المتبادلين.
  let canCall = false;
  if (!conversation.isGroup && otherMembership) {
    const follows = await prisma.follow.findMany({
      where: {
        OR: [
          { followerId: req.userId, followingId: otherMembership.userId },
          { followerId: otherMembership.userId, followingId: req.userId },
        ],
      },
      select: { followerId: true },
    });
    canCall = follows.length === 2;
  }

  res.json({
    conversation: {
      id: conversation.id,
      isGroup: conversation.isGroup,
      name: conversation.name,
      avatar: conversation.avatar,
      members: conversation.members.map((m) => hideLastSeen(m.user)),
      otherLastReadAt: showReadReceipts ? otherMembership?.lastReadAt || null : null,
      canCall,
    },
    messages,
  });
});

router.post('/conversations/:id/messages', auth, async (req, res) => {
  const conversationId = parseInt(req.params.id);
  const membership = await getMembership(conversationId, req.userId);
  if (!membership) return res.status(403).json({ error: 'ليس لديك وصول لهذه المحادثة' });

  const content = (req.body.content || '').trim();
  const type = ['image', 'audio'].includes(req.body.type) ? req.body.type : 'text';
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
    include: messageInclude,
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

// تفاعل بإيموجي على رسالة (الضغط مرة أخرى على نفس الإيموجي يزيله).
router.post('/messages/:id/reactions', auth, async (req, res) => {
  const messageId = parseInt(req.params.id);
  const emoji = String(req.body.emoji || '').slice(0, 8);
  if (!emoji) return res.status(400).json({ error: 'اختر تفاعلاً' });

  const message = await prisma.message.findUnique({ where: { id: messageId } });
  if (!message) return res.status(404).json({ error: 'الرسالة غير موجودة' });

  const membership = await getMembership(message.conversationId, req.userId);
  if (!membership) return res.status(403).json({ error: 'ليس لديك وصول لهذه المحادثة' });

  const existing = await prisma.reaction.findUnique({
    where: { messageId_userId: { messageId, userId: req.userId } },
  });

  if (existing && existing.emoji === emoji) {
    await prisma.reaction.delete({ where: { id: existing.id } });
  } else {
    await prisma.reaction.upsert({
      where: { messageId_userId: { messageId, userId: req.userId } },
      update: { emoji },
      create: { messageId, userId: req.userId, emoji },
    });
  }

  const reactions = await prisma.reaction.findMany({
    where: { messageId },
    select: { userId: true, emoji: true },
  });
  res.json({ reactions });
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

module.exports = router;
