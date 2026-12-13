const express = require('express');
const bcrypt = require('bcryptjs');
const { OAuth2Client } = require('google-auth-library');
const prisma = require('../lib/prisma');
const { sign } = require('../lib/tokens');
const { publicUser } = require('../lib/serialize');
const auth = require('../middleware/auth');

const router = express.Router();
const clean = (value) => String(value || '').trim();
const digitsOnly = (value) => String(value || '').replace(/\D/g, '');
const COLORS = ['#2DD4BF', '#60A5FA', '#F472B6', '#FBBF24', '#A78BFA', '#34D399', '#FB7185', '#38BDF8'];
const EMAIL_RE = /^\S+@\S+\.\S+$/;
const USERNAME_RE = /^[a-z0-9._]{3,20}$/;

// رقم الهاتف يُخزَّن بصيغة دولية بالأرقام فقط: 967771234567
const normalizePhone = (value) => digitsOnly(value).replace(/^0+/, '');

const usernameFromEmail = async (email) => {
  let base = clean(email).split('@')[0].toLowerCase().replace(/[^a-z0-9._]/g, '').slice(0, 15);
  if (base.length < 3) base = `qurb${Math.floor(Math.random() * 90000) + 10000}`;
  let candidate = base;
  let attempt = 0;
  while (await prisma.user.findUnique({ where: { username: candidate } })) {
    attempt += 1;
    candidate = `${base}${attempt}`.slice(0, 20);
  }
  return candidate;
};

const googleClientId = () => clean(process.env.GOOGLE_CLIENT_ID);

router.get('/config', (req, res) => {
  return res.json({ googleClientId: googleClientId() });
});

router.post('/register', async (req, res) => {
  const name = clean(req.body.name);
  const username = clean(req.body.username).toLowerCase().replace(/^@/, '');
  const email = clean(req.body.email).toLowerCase();
  const phone = normalizePhone(req.body.phone);
  const password = String(req.body.password || '');

  if (name.length < 2) return res.status(400).json({ error: 'الاسم قصير جداً' });
  if (!USERNAME_RE.test(username)) {
    return res.status(400).json({ error: 'اسم المستخدم من 3 إلى 20 حرفاً إنجليزياً أو رقماً' });
  }
  if (!email && !phone) return res.status(400).json({ error: 'أدخل بريداً إلكترونياً أو رقم هاتف' });
  if (email && !EMAIL_RE.test(email)) return res.status(400).json({ error: 'البريد الإلكتروني غير صالح' });
  if (phone && (phone.length < 8 || phone.length > 15)) return res.status(400).json({ error: 'رقم الهاتف غير صالح' });
  if (password.length < 6) return res.status(400).json({ error: 'كلمة المرور 6 أحرف على الأقل' });

  const clash = await prisma.user.findFirst({
    where: { OR: [...(email ? [{ email }] : []), { username }, ...(phone ? [{ phone }] : [])] },
  });
  if (clash) {
    if (clash.username === username) return res.status(409).json({ error: 'اسم المستخدم محجوز' });
    if (email && clash.email === email) return res.status(409).json({ error: 'هذا البريد مستخدم بالفعل' });
    return res.status(409).json({ error: 'رقم الهاتف مسجل بالفعل' });
  }

  const user = await prisma.user.create({
    data: {
      name,
      username,
      email: email || null,
      phone: phone || null,
      password: await bcrypt.hash(password, 10),
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
    },
  });

  return res.json({ token: sign(user), user: publicUser(user) });
});

router.post('/login', async (req, res) => {
  const identifier = clean(req.body.identifier || req.body.email || req.body.username || req.body.phone).toLowerCase();
  const password = String(req.body.password || '');
  if (!identifier || !password) return res.status(400).json({ error: 'أدخل بياناتك كاملة' });

  const phone = normalizePhone(identifier);
  const where = { OR: [{ email: identifier }, { username: identifier }] };
  if (phone.length >= 8) where.OR.push({ phone });

  const user = await prisma.user.findFirst({ where });
  if (!user || !user.password) {
    return res.status(401).json({
      error: user ? 'هذا الحساب مسجّل بجوجل، استخدم زر الدخول بجوجل' : 'البريد أو كلمة المرور غير صحيحة',
    });
  }
  if (!(await bcrypt.compare(password, user.password))) {
    return res.status(401).json({ error: 'البريد أو كلمة المرور غير صحيحة' });
  }

  return res.json({ token: sign(user), user: publicUser(user) });
});

router.post('/google', async (req, res) => {
  const clientId = googleClientId();
  if (!clientId) return res.status(503).json({ error: 'تسجيل الدخول بجوجل غير مُهيأ بعد' });

  const credential = clean(req.body.credential);
  if (!credential) return res.status(400).json({ error: 'رمز جوجل مفقود' });

  let payload;
  try {
    const ticket = await new OAuth2Client(clientId).verifyIdToken({ idToken: credential, audience: clientId });
    payload = ticket.getPayload();
  } catch (error) {
    return res.status(401).json({ error: 'تعذّر التحقق من حساب جوجل، حاول مرة أخرى' });
  }

  const email = clean(payload && payload.email).toLowerCase();
  if (!email) return res.status(400).json({ error: 'حساب جوجل بدون بريد إلكتروني' });

  let user = await prisma.user.findFirst({
    where: { OR: [{ googleId: payload.sub }, { email }] },
  });

  if (user) {
    if (!user.googleId) user = await prisma.user.update({ where: { id: user.id }, data: { googleId: payload.sub } });
  } else {
    user = await prisma.user.create({
      data: {
        name: clean(payload.name) || email.split('@')[0],
        username: await usernameFromEmail(email),
        email,
        googleId: payload.sub,
        password: null,
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
      },
    });
  }

  return res.json({ token: sign(user), user: publicUser(user) });
});

router.post('/password', auth, async (req, res) => {
  const current = String(req.body.currentPassword || '');
  const next = String(req.body.newPassword || '');
  if (next.length < 6) return res.status(400).json({ error: 'كلمة المرور الجديدة 6 أحرف على الأقل' });
  if (req.user.password && !(await bcrypt.compare(current, req.user.password))) {
    return res.status(401).json({ error: 'كلمة المرور الحالية غير صحيحة' });
  }

  await prisma.user.update({ where: { id: req.user.id }, data: { password: await bcrypt.hash(next, 10) } });
  return res.json({ ok: true });
});

router.get('/me', auth, async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user.id },
    include: { _count: { select: { followers: true, following: true } } },
  });
  return res.json({
    user: {
      ...publicUser(user),
      email: user.email,
      phone: user.phone,
      hasPassword: Boolean(user.password),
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
      email: user.email,
      phone: user.phone,
      hasPassword: Boolean(user.password),
      lastSeen: user.lastSeen,
      readReceipts: user.readReceipts,
      showLastSeen: user.showLastSeen,
      followersCount: user._count.followers,
      followingCount: user._count.following,
    },
  });
});

module.exports = router;
