const express = require('express');
const prisma = require('../lib/prisma');
const auth = require('../middleware/auth');
const { publicUser } = require('../lib/serialize');

const router = express.Router();
router.use(auth);

const DAY = 24 * 60 * 60 * 1000;

const statusView = (status, meId) => ({
  id: status.id,
  body: status.body,
  color: status.color,
  createdAt: status.createdAt,
  expiresAt: status.expiresAt,
  mine: status.userId === meId,
  seen: status.userId === meId ? true : (status.views?.length ?? 0) > 0,
  views: status.userId === meId ? (status._count?.views ?? 0) : undefined,
});

router.get('/', async (req, res) => {
  const now = new Date();

  const mine = await prisma.status.findMany({
    where: { userId: req.user.id, expiresAt: { gt: now } },
    orderBy: { createdAt: 'asc' },
    include: { views: { where: { viewerId: req.user.id } }, _count: { select: { views: true } } },
  });

  const followed = await prisma.follow.findMany({ where: { followerId: req.user.id }, select: { followingId: true } });
  const ids = followed.map((row) => row.followingId);

  const others = ids.length
    ? await prisma.status.findMany({
        where: { userId: { in: ids }, expiresAt: { gt: now } },
        orderBy: { createdAt: 'asc' },
        include: { user: true, views: { where: { viewerId: req.user.id } } },
      })
    : [];

  const groups = new Map();
  for (const status of others) {
    if (!groups.has(status.userId)) {
      groups.set(status.userId, { user: publicUser(status.user), statuses: [], unseen: 0 });
    }
    const group = groups.get(status.userId);
    group.statuses.push(statusView(status, req.user.id));
    if (!status.views.length) group.unseen += 1;
  }

  const feed = [...groups.values()].sort(
    (a, b) => new Date(b.statuses[b.statuses.length - 1].createdAt) - new Date(a.statuses[a.statuses.length - 1].createdAt)
  );

  return res.json({ mine: mine.map((status) => statusView(status, req.user.id)), feed });
});

router.post('/', async (req, res) => {
  const body = String(req.body.body || '').trim().slice(0, 280);
  if (!body) return res.status(400).json({ error: 'اكتب نص الحالة أولاً' });

  const status = await prisma.status.create({
    data: {
      userId: req.user.id,
      body,
      color: req.user.color,
      expiresAt: new Date(Date.now() + DAY),
    },
    include: { views: true, _count: { select: { views: true } } },
  });

  return res.json(statusView(status, req.user.id));
});

router.post('/:id/view', async (req, res) => {
  const id = Number(req.params.id);
  const status = await prisma.status.findUnique({ where: { id } });
  if (!status) return res.status(404).json({ error: 'الحالة غير موجودة' });
  if (status.userId === req.user.id) return res.json({ ok: true });

  await prisma.statusView.upsert({
    where: { statusId_viewerId: { statusId: id, viewerId: req.user.id } },
    update: {},
    create: { statusId: id, viewerId: req.user.id },
  });

  return res.json({ ok: true });
});

router.delete('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const status = await prisma.status.findUnique({ where: { id } });
  if (!status) return res.status(404).json({ error: 'الحالة غير موجودة' });
  if (status.userId !== req.user.id) return res.status(403).json({ error: 'لا يمكنك حذف حالة غيرك' });

  await prisma.status.delete({ where: { id } });
  return res.json({ ok: true });
});

module.exports = router;
