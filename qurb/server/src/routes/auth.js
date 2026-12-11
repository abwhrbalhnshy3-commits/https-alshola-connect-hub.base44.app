const express = require('express');
const bcrypt = require('bcryptjs');
const prisma = require('../lib/prisma');
const { sign } = require('../lib/tokens');
const { publicUser } = require('../lib/serialize');
const auth = require('../middleware/auth');

const router = express.Router();
const clean = (value) => String(value || '').trim();
const COLORS = ['#2DD4BF', '#60A5FA', '#F472B6', '#FBBF24', '#A78BFA', '#34D399', '#FB7185', '#38BDF8'];

router.post('/register', async (req, res) => {
  const name = clean(req.body.name);
  const username = clean(req.body.username).toLowerCase().replace(/^@/, '');
  const email = clean(req.body.email).toLowerCase();
  const password = String(req.body.password || '');

  if (name.length < 2) return res.status(400).json({ error: 'الاسم قصير جداً' });
  if (!/^[a-z0-9._]{3,20}$/.test(username)) {
    return res.status(400).json({ error: 'اسم المستخدم من 3 إلى 20 حرفاً إنجليزياً أو رقماً' });
  }
  if (!/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ error: 'البريد الإلكتروني غير صالح' });
  if (password.length < 6) return res.status(400).json({ error: 'كلمة المرور 6 أحرف على الأقل' });

  const clash = await prisma.user.findFirst({ where: { OR: [{ email }, { username }] } });
  if (clash) {
    return res.status(409).json({ error: clash.email === email ? 'هذا البريد مستخدم بالفعل' : 'اسم المستخدم محجوز' });
  }

  const user = await prisma.user.create({
    data: {
      name,
      username,
      email,
      password: await bcrypt.hash(password, 10),
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
    },
  });

  return res.json({ token: sign(user), user: publicUser(user) });
});

router.post('/login', async (req, res) => {
  const identifier = clean(req.body.identifier || req.body.email || req.body.username).toLowerCase();
  const password = String(req.body.password || '');
  if (!identifier || !password) return res.status(400).json({ error: 'أدخل بياناتك كاملة' });

  const user = await prisma.user.findFirst({ where: { OR: [{ email: identifier }, { username: identifier }] } });
  if (!user || !(await bcrypt.compare(password, user.password))) {
    return res.status(401).json({ error: 'البريد أو كلمة المرور غير صحيحة' });
  }

  return res.json({ token: sign(user), user: publicUser(user) });
});

router.get('/me', auth, async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user.id },
    include: { _count: { select: { followers: true, following: true } } },
  });
  return res.json({
    user: {
      ...publicUser(user),
      lastSeen: user.lastSeen,
      readReceipts: user.readReceipts,
      showLastSeen: user.showLastSeen,
      followersCount: user._count.followers,
      followingCount: user._count.following,
    },
  });
});

router.patch('/me', auth, async (req, res) => {
  const data = {};
  if (req.body.name !== undefined) {
    const name = clean(req.body.name);
    if (name.length < 2) return res.status(400).json({ error: 'الاسم قصير جداً' });
    data.name = name;
  }
  if (req.body.about !== undefined) data.about = clean(req.body.about).slice(0, 120);
  if (req.body.color !== undefined && /^#[0-9a-fA-F]{6}$/.test(req.body.color)) data.color = req.body.color;
  if (req.body.readReceipts !== undefined) data.readReceipts = Boolean(req.body.readReceipts);
  if (req.body.showLastSeen !== undefined) data.showLastSeen = Boolean(req.body.showLastSeen);

  const user = await prisma.user.update({
    where: { id: req.user.id },
    data,
    include: { _count: { select: { followers: true, following: true } } },
  });
  return res.json({
    user: {
      ...publicUser(user),
      lastSeen: user.lastSeen,
      readReceipts: user.readReceipts,
      showLastSeen: user.showLastSeen,
      followersCount: user._count.followers,
      followingCount: user._count.following,
    },
  });
});

module.exports = router;
