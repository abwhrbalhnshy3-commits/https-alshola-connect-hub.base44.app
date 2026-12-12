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
};

// بعد هذه المدة تُعتبر المكالمة الرنّانة فائتة تلقائياً.
const RING_WINDOW_MS = 60 * 1000;

function shapeCall(call, userId) {
  const outgoing = call.callerId === userId;
  return {
    id: call.id,
    type: call.type,
    status: call.status,
    duration: call.duration,
    createdAt: call.createdAt,
    answeredAt: call.answeredAt,
    endedAt: call.endedAt,
    outgoing,
    user: outgoing ? call.callee : call.caller,
  };
}

// المكالمات متاحة فقط بين مستخدمين يتابع كل منهما الآخر.
async function areMutualFollowers(a, b) {
  const rows = await prisma.follow.findMany({
    where: {
      OR: [
        { followerId: a, followingId: b },
        { followerId: b, followingId: a },
      ],
    },
    select: { followerId: true },
  });
  return rows.length === 2;
}

async function findCallForUser(id, userId) {
  const call = await prisma.call.findUnique({
    where: { id },
    include: {
      caller: { select: userSelect },
      callee: { select: userSelect },
    },
  });
  if (!call) return null;
  if (call.callerId !== userId && call.calleeId !== userId) return null;
  return call;
}

// أي مكالمة ما زالت رنّانة بعد المهلة تُسجّل فائتة حتى لا تظل عالقة.
async function expireIfStale(call) {
  if (call.status !== 'ringing') return call;
  if (Date.now() - new Date(call.createdAt).getTime() < RING_WINDOW_MS) return call;
  return prisma.call.update({
    where: { id: call.id },
    data: { status: 'missed', endedAt: new Date() },
    include: {
      caller: { select: userSelect },
      callee: { select: userSelect },
    },
  });
}

router.get('/', auth, async (req, res) => {
  const calls = await prisma.call.findMany({
    where: {
      OR: [{ callerId: req.userId }, { calleeId: req.userId }],
      status: { not: 'ringing' },
    },
    include: {
      caller: { select: userSelect },
      callee: { select: userSelect },
    },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });

  res.json({ calls: calls.map((call) => shapeCall(call, req.userId)) });
});

// مكالمة واردة تنتظر الرد الآن.
router.get('/incoming', auth, async (req, res) => {
  const call = await prisma.call.findFirst({
    where: {
      calleeId: req.userId,
      status: 'ringing',
      createdAt: { gt: new Date(Date.now() - RING_WINDOW_MS) },
    },
    orderBy: { createdAt: 'desc' },
    include: {
      caller: { select: userSelect },
      callee: { select: userSelect },
    },
  });
  res.json({ call: call ? shapeCall(call, req.userId) : null });
});

// من يمكنني الاتصال به: المتابعون المتبادلون فقط.
router.get('/contacts', auth, async (req, res) => {
  const [following, followers] = await Promise.all([
    prisma.follow.findMany({ where: { followerId: req.userId }, select: { followingId: true } }),
    prisma.follow.findMany({ where: { followingId: req.userId }, select: { followerId: true } }),
  ]);

  const followingIds = new Set(following.map((row) => row.followingId));
  const mutualIds = followers.map((row) => row.followerId).filter((id) => followingIds.has(id));
  if (!mutualIds.length) return res.json({ contacts: [] });

  const contacts = await prisma.user.findMany({
    where: { id: { in: mutualIds } },
    select: userSelect,
    orderBy: { name: 'asc' },
  });

  res.json({ contacts });
});

router.post('/', auth, async (req, res) => {
  const calleeId = parseInt(req.body.calleeId);
  if (!calleeId || calleeId === req.userId) {
    return res.status(400).json({ error: 'مستخدم غير صالح' });
  }
  const callee = await prisma.user.findUnique({ where: { id: calleeId } });
  if (!callee) return res.status(404).json({ error: 'المستخدم غير موجود' });

  if (!(await areMutualFollowers(req.userId, calleeId))) {
    return res.status(403).json({
      error: 'المكالمات متاحة فقط بين المستخدمين المتابعين لبعضهم البعض',
    });
  }

  // إن كانت هناك مكالمة قيد الرنين بالفعل نعيد استخدامها بدل تكرارها.
  const active = await prisma.call.findFirst({
    where: {
      callerId: req.userId,
      calleeId,
      status: 'ringing',
      createdAt: { gt: new Date(Date.now() - RING_WINDOW_MS) },
    },
    include: {
      caller: { select: userSelect },
      callee: { select: userSelect },
    },
  });
  if (active) return res.json({ call: shapeCall(active, req.userId) });

  const call = await prisma.call.create({
    data: {
      callerId: req.userId,
      calleeId,
      type: req.body.type === 'video' ? 'video' : 'voice',
      status: 'ringing',
    },
    include: {
      caller: { select: userSelect },
      callee: { select: userSelect },
    },
  });

  res.json({ call: shapeCall(call, req.userId) });
});

// حالة المكالمة + إشارات WebRTC الجديدة منذ رقم معيّن.
router.get('/:id', auth, async (req, res) => {
  let call = await findCallForUser(parseInt(req.params.id), req.userId);
  if (!call) return res.status(404).json({ error: 'المكالمة غير موجودة' });

  call = await expireIfStale(call);

  const since = Math.max(0, parseInt(req.query.since) || 0);
  const signals = await prisma.callSignal.findMany({
    where: { callId: call.id, id: { gt: since }, fromUserId: { not: req.userId } },
    orderBy: { id: 'asc' },
    take: 100,
  });

  res.json({
    call: shapeCall(call, req.userId),
    signals: signals.map((signal) => ({ id: signal.id, kind: signal.kind, payload: signal.payload })),
  });
});

router.post('/:id/signal', auth, async (req, res) => {
  const call = await findCallForUser(parseInt(req.params.id), req.userId);
  if (!call) return res.status(404).json({ error: 'المكالمة غير موجودة' });

  const kind = String(req.body.kind || '');
  if (!['offer', 'answer', 'ice', 'end'].includes(kind)) {
    return res.status(400).json({ error: 'نوع إشارة غير معروف' });
  }

  const payload = typeof req.body.payload === 'string' ? req.body.payload : JSON.stringify(req.body.payload || {});
  const signal = await prisma.callSignal.create({
    data: { callId: call.id, fromUserId: req.userId, kind, payload },
  });

  res.json({ id: signal.id });
});

router.post('/:id/answer', auth, async (req, res) => {
  const call = await findCallForUser(parseInt(req.params.id), req.userId);
  if (!call) return res.status(404).json({ error: 'المكالمة غير موجودة' });
  if (call.calleeId !== req.userId) {
    return res.status(403).json({ error: 'يمكن للمستلم فقط الرد على المكالمة' });
  }

  const updated = await prisma.call.update({
    where: { id: call.id },
    data: { status: 'answered', answeredAt: new Date() },
  });
  res.json({ call: { id: updated.id, status: updated.status } });
});

router.post('/:id/reject', auth, async (req, res) => {
  const call = await findCallForUser(parseInt(req.params.id), req.userId);
  if (!call) return res.status(404).json({ error: 'المكالمة غير موجودة' });

  await prisma.call.update({
    where: { id: call.id },
    data: { status: 'rejected', endedAt: new Date() },
  });
  await prisma.callSignal.create({
    data: { callId: call.id, fromUserId: req.userId, kind: 'end', payload: '{}' },
  });
  res.json({ success: true });
});

router.post('/:id/end', auth, async (req, res) => {
  const call = await findCallForUser(parseInt(req.params.id), req.userId);
  if (!call) return res.status(404).json({ error: 'المكالمة غير موجودة' });

  const endedAt = new Date();
  const duration = call.answeredAt
    ? Math.max(0, Math.round((endedAt.getTime() - new Date(call.answeredAt).getTime()) / 1000))
    : Math.max(0, parseInt(req.body.duration) || 0);

  const status =
    call.status === 'answered' ? 'answered' : call.status === 'rejected' ? 'rejected' : 'missed';

  const updated = await prisma.call.update({
    where: { id: call.id },
    data: { status, duration, endedAt },
  });

  await prisma.callSignal.create({
    data: { callId: call.id, fromUserId: req.userId, kind: 'end', payload: '{}' },
  });

  res.json({ call: { id: updated.id, status: updated.status, duration: updated.duration } });
});

router.delete('/:id', auth, async (req, res) => {
  const call = await findCallForUser(parseInt(req.params.id), req.userId);
  if (!call) return res.status(404).json({ error: 'المكالمة غير موجودة' });
  await prisma.call.delete({ where: { id: call.id } });
  res.json({ success: true });
});

module.exports = router;
