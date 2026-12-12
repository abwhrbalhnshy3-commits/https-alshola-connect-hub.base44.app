const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { PrismaClient } = require('@prisma/client');
const auth = require('../middleware/auth');

const router = express.Router();
const prisma = new PrismaClient();

function sanitize(user) {
  return {
    id: user.id,
    name: user.name,
    username: user.username,
    email: user.email,
    phone: user.phone || '',
    bio: user.bio,
    avatar: user.avatar,
    about: user.about,
    lastSeen: user.lastSeen,
    showLastSeen: user.showLastSeen,
    readReceipts: user.readReceipts,
  };
}

// يوحّد رقم الهاتف إلى +<المفتاح><الرقم>، ويعيد null إذا كان فارغاً.
function normalizePhone(value) {
  if (!value) return null;
  const digits = String(value).replace(/\D/g, '');
  if (!digits) return null;
  return `+${digits}`;
}

router.post('/register', async (req, res) => {
  try {
    const { name, username, email, password } = req.body;
    const phone = normalizePhone(req.body.phone);

    if (!name || !username || !email || !password) {
      return res.status(400).json({ error: 'جميع الحقول مطلوبة' });
    }

    if (!phone || phone.length < 8) {
      return res.status(400).json({ error: 'أدخل رقم هاتف صحيح مع مفتاح الدولة' });
    }

    const existing = await prisma.user.findFirst({
      where: { OR: [{ email }, { username }, { phone }] },
    });
    if (existing) {
      return res.status(400).json({ error: 'المستخدم موجود بالفعل — البريد أو اسم المستخدم أو رقم الهاتف مستخدم' });
    }

    const hashed = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: { name, username, email, phone, password: hashed },
    });

    const token = jwt.sign({ userId: user.id }, process.env.JWT_SECRET);
    res.json({ token, user: sanitize(user) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// الدخول برقم الهاتف أو البريد الإلكتروني أو اسم المستخدم.
router.post('/login', async (req, res) => {
  try {
    const { password } = req.body;
    const rawIdentifier = req.body.identifier || req.body.phone || req.body.email || '';
    const identifier = String(rawIdentifier).trim();

    if (!identifier || !password) {
      return res.status(400).json({ error: 'رقم الهاتف وكلمة المرور مطلوبان' });
    }

    const phone = normalizePhone(identifier);
    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { email: identifier },
          { username: identifier },
          ...(phone ? [{ phone }] : []),
        ],
      },
    });

    if (!user) {
      return res.status(400).json({ error: 'بيانات الدخول غير صحيحة' });
    }

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) {
      return res.status(400).json({ error: 'بيانات الدخول غير صحيحة' });
    }

    const token = jwt.sign({ userId: user.id }, process.env.JWT_SECRET);
    res.json({ token, user: sanitize(user) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/me', auth, async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.userId },
    select: {
      id: true, name: true, username: true, email: true, phone: true,
      bio: true, avatar: true, about: true, lastSeen: true,
      showLastSeen: true, readReceipts: true,
    },
  });
  if (!user) return res.status(404).json({ error: 'المستخدم غير موجود' });
  res.json({ user });
});

module.exports = router;
