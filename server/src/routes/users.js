const express = require('express');
const { PrismaClient } = require('@prisma/client');
const auth = require('../middleware/auth');

const router = express.Router();
const prisma = new PrismaClient();

// These specific routes must come before /:id to avoid conflicts
router.put('/profile', auth, async (req, res) => {
  const { name, bio, avatar, about } = req.body;
  const data = {};
  if (name !== undefined) data.name = name;
  if (bio !== undefined) data.bio = bio;
  if (avatar !== undefined) data.avatar = avatar;
  if (about !== undefined) data.about = about;
  // إعدادات الخصوصية تُحفظ على الخادم حتى تُطبَّق فعلياً على الآخرين.
  if (typeof req.body.showLastSeen === 'boolean') data.showLastSeen = req.body.showLastSeen;
  if (typeof req.body.readReceipts === 'boolean') data.readReceipts = req.body.readReceipts;

  const user = await prisma.user.update({
    where: { id: req.userId },
    data,
    select: {
      id: true, name: true, username: true, email: true,
      bio: true, avatar: true, about: true, lastSeen: true,
      showLastSeen: true, readReceipts: true,
    },
  });
  res.json({ user });
});

router.get('/suggestions/all', auth, async (req, res) => {
  const followingIds = await prisma.follow.findMany({
    where: { followerId: req.userId },
    select: { followingId: true },
  });
  const excludeIds = [req.userId, ...followingIds.map((f) => f.followingId)];

  const users = await prisma.user.findMany({
    where: { id: { notIn: excludeIds } },
    select: { id: true, name: true, username: true, avatar: true, bio: true },
    take: 5,
  });
  res.json({ users });
});

router.get('/search/all', auth, async (req, res) => {
  const q = (req.query.q || '').trim();
  if (!q) return res.json({ users: [] });
  const users = await prisma.user.findMany({
    where: {
      OR: [
        { name: { contains: q, mode: 'insensitive' } },
        { username: { contains: q, mode: 'insensitive' } },
      ],
    },
    select: { id: true, name: true, username: true, avatar: true, bio: true },
    take: 20,
  });
  res.json({ users });
});

// نظرة شاملة على شبكة المتابعة الخاصة بالمستخدم الحالي (متابعون / أتابع / اقتراحات)
router.get('/me/follow', auth, async (req, res) => {
  const me = req.userId;
  const select = { id: true, name: true, username: true, avatar: true, bio: true };

  const [followingRows, followerRows] = await Promise.all([
    prisma.follow.findMany({
      where: { followerId: me },
      include: { following: { select } },
      orderBy: { id: 'desc' },
    }),
    prisma.follow.findMany({
      where: { followingId: me },
      include: { follower: { select } },
      orderBy: { id: 'desc' },
    }),
  ]);

  const myFollowingIds = new Set(followingRows.map((row) => row.followingId));
  const followerIds = new Set(followerRows.map((row) => row.followerId));

  const following = followingRows.map((row) => ({
    ...row.following,
    isFollowing: true,
    followsYou: followerIds.has(row.followingId),
  }));

  const followers = followerRows.map((row) => ({
    ...row.follower,
    isFollowing: myFollowingIds.has(row.followerId),
    followsYou: true,
  }));

  const suggestions = await prisma.user.findMany({
    where: { id: { notIn: [me, ...myFollowingIds] } },
    select,
    take: 10,
  });

  res.json({
    following,
    followers,
    suggestions,
    counts: { following: following.length, followers: followers.length },
  });
});

// مزامنة جهات اتصال الهاتف: نبحث عن المستخدمين المسجلين بأرقام موجودة في دفتر هاتف المستخدم.
function digitsOnly(value) {
  return String(value || '').replace(/\D/g, '').replace(/^00/, '');
}

router.post('/contacts/sync', auth, async (req, res) => {
  const raw = Array.isArray(req.body.phones) ? req.body.phones : [];
  const phones = [...new Set(raw.map(digitsOnly).filter((p) => p.length >= 7))];
  if (!phones.length) {
    return res.json({ users: [], scanned: 0, matched: 0 });
  }

  const [candidates, followingRows] = await Promise.all([
    prisma.user.findMany({
      where: { phone: { not: null }, id: { not: req.userId } },
      select: { id: true, name: true, username: true, avatar: true, bio: true, phone: true },
    }),
    prisma.follow.findMany({ where: { followerId: req.userId }, select: { followingId: true } }),
  ]);
  const followingIds = new Set(followingRows.map((row) => row.followingId));

  // نقارن آخر 9 أرقام حتى يتطابق الرقم المحلي (07xxxxxxxx) مع المسجل (+9677xxxxxxxx).
  const tail = (value) => value.slice(-9);
  const matches = (contact, stored) =>
    contact === stored ||
    (contact.length >= 8 && stored.length >= 8 && tail(contact) === tail(stored));

  const users = candidates
    .filter((user) => {
      const stored = digitsOnly(user.phone);
      return stored && phones.some((contact) => matches(contact, stored));
    })
    .map((user) => ({ ...user, isFollowing: followingIds.has(user.id) }));

  res.json({ users, scanned: phones.length, matched: users.length });
});

router.get('/:id', async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: parseInt(req.params.id) },
    select: {
      id: true, name: true, username: true, bio: true, avatar: true, createdAt: true,
      _count: { select: { posts: true, followers: true, following: true } },
    },
  });
  if (!user) return res.status(404).json({ error: 'المستخدم غير موجود' });
  res.json({ user });
});

router.get('/:id/posts', async (req, res) => {
  const posts = await prisma.post.findMany({
    where: { userId: parseInt(req.params.id) },
    include: {
      user: { select: { id: true, name: true, username: true, avatar: true } },
      likes: { select: { userId: true } },
      comments: {
        include: { user: { select: { id: true, name: true, username: true, avatar: true } } },
        orderBy: { createdAt: 'desc' },
      },
    },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ posts });
});

router.post('/:id/follow', auth, async (req, res) => {
  const followingId = parseInt(req.params.id);
  if (followingId === req.userId) {
    return res.status(400).json({ error: 'لا يمكنك متابعة نفسك' });
  }

  const existing = await prisma.follow.findUnique({
    where: { followerId_followingId: { followerId: req.userId, followingId } },
  });

  if (existing) {
    await prisma.follow.delete({ where: { id: existing.id } });
    res.json({ following: false });
  } else {
    await prisma.follow.create({ data: { followerId: req.userId, followingId } });
    res.json({ following: true });
  }
});

router.get('/:id/isFollowing', auth, async (req, res) => {
  const existing = await prisma.follow.findUnique({
    where: { followerId_followingId: { followerId: req.userId, followingId: parseInt(req.params.id) } },
  });
  res.json({ following: !!existing });
});

router.get('/:id/followers', auth, async (req, res) => {
  const targetId = parseInt(req.params.id);
  const [follows, mine] = await Promise.all([
    prisma.follow.findMany({
      where: { followingId: targetId },
      include: { follower: { select: { id: true, name: true, username: true, avatar: true, bio: true } } },
      orderBy: { id: 'desc' },
    }),
    prisma.follow.findMany({ where: { followerId: req.userId }, select: { followingId: true } }),
  ]);
  const myFollowingIds = new Set(mine.map((f) => f.followingId));
  res.json({
    users: follows.map((f) => ({
      ...f.follower,
      isFollowing: myFollowingIds.has(f.followerId),
      followsYou: true,
    })),
  });
});

router.get('/:id/following', auth, async (req, res) => {
  const targetId = parseInt(req.params.id);
  const [follows, followersOfMe] = await Promise.all([
    prisma.follow.findMany({
      where: { followerId: targetId },
      include: { following: { select: { id: true, name: true, username: true, avatar: true, bio: true } } },
      orderBy: { id: 'desc' },
    }),
    prisma.follow.findMany({ where: { followingId: req.userId }, select: { followerId: true } }),
  ]);
  const followerIds = new Set(followersOfMe.map((f) => f.followerId));
  res.json({
    users: follows.map((f) => ({
      ...f.following,
      isFollowing: true,
      followsYou: followerIds.has(f.followingId),
    })),
  });
});

module.exports = router;
