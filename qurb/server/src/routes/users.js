const express = require('express');
const prisma = require('../lib/prisma');
const auth = require('../middleware/auth');
const { publicUser } = require('../lib/serialize');

const router = express.Router();
router.use(auth);

const relationInclude = (meId) => ({
  followers: { where: { followerId: meId }, select: { id: true } },
  following: { where: { followingId: meId }, select: { id: true } },
  _count: { select: { followers: true, following: true } },
});

const socialView = (user) => ({
  ...publicUser(user),
  followersCount: user._count?.followers ?? 0,
  followingCount: user._count?.following ?? 0,
  isFollowing: (user.followers?.length ?? 0) > 0,
  followsMe: (user.following?.length ?? 0) > 0,
});

router.get('/', async (req, res) => {
  const query = String(req.query.q || '').trim();
  const users = await prisma.user.findMany({
    where: {
      id: { not: req.user.id },
      ...(query
        ? { OR: [{ name: { contains: query, mode: 'insensitive' } }, { username: { contains: query, mode: 'insensitive' } }] }
        : {}),
    },
    orderBy: { name: 'asc' },
    take: 50,
    include: relationInclude(req.user.id),
  });

  return res.json(users.map(socialView));
});

router.get('/:id', async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: Number(req.params.id) },
    include: relationInclude(req.user.id),
  });
  if (!user) return res.status(404).json({ error: 'المستخدم غير موجود' });
  return res.json(socialView(user));
});

router.post('/:id/follow', async (req, res) => {
  const followingId = Number(req.params.id);
  if (!followingId || followingId === req.user.id) return res.status(400).json({ error: 'لا يمكنك متابعة نفسك' });

  const target = await prisma.user.findUnique({ where: { id: followingId } });
  if (!target) return res.status(404).json({ error: 'المستخدم غير موجود' });

  await prisma.follow.upsert({
    where: { followerId_followingId: { followerId: req.user.id, followingId } },
    update: {},
    create: { followerId: req.user.id, followingId },
  });

  const user = await prisma.user.findUnique({ where: { id: followingId }, include: relationInclude(req.user.id) });
  return res.json(socialView(user));
});

router.delete('/:id/follow', async (req, res) => {
  const followingId = Number(req.params.id);
  if (!followingId) return res.status(400).json({ error: 'مستخدم غير صالح' });

  await prisma.follow.deleteMany({ where: { followerId: req.user.id, followingId } });

  const user = await prisma.user.findUnique({ where: { id: followingId }, include: relationInclude(req.user.id) });
  if (!user) return res.status(404).json({ error: 'المستخدم غير موجود' });
  return res.json(socialView(user));
});

router.get('/:id/followers', async (req, res) => {
  const rows = await prisma.follow.findMany({
    where: { followingId: Number(req.params.id) },
    orderBy: { createdAt: 'desc' },
    include: { follower: { include: relationInclude(req.user.id) } },
  });
  return res.json(rows.map((row) => socialView(row.follower)));
});

router.get('/:id/following', async (req, res) => {
  const rows = await prisma.follow.findMany({
    where: { followerId: Number(req.params.id) },
    orderBy: { createdAt: 'desc' },
    include: { following: { include: relationInclude(req.user.id) } },
  });
  return res.json(rows.map((row) => socialView(row.following)));
});

module.exports = router;
