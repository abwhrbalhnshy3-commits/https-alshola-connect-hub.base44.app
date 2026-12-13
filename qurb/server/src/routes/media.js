const express = require('express');
const prisma = require('../lib/prisma');
const auth = require('../middleware/auth');

const router = express.Router();
const MAX_BYTES = 6 * 1024 * 1024;

// رفع مقطع صوتي (base64) وحفظه في قاعدة البيانات، وإرجاع رابطاً ثابتاً
router.post('/', auth, async (req, res) => {
  const dataUrl = String(req.body.dataUrl || '');
  const match = dataUrl.match(/^data:(audio\/[a-z0-9.+-]+);base64,(.+)$/i);
  if (!match) return res.status(400).json({ error: 'ملف صوتي غير صالح' });

  const mime = match[1].toLowerCase();
  const buffer = Buffer.from(match[2], 'base64');
  if (!buffer.length) return res.status(400).json({ error: 'الملف الصوتي فارغ' });
  if (buffer.length > MAX_BYTES) return res.status(413).json({ error: 'المقطع الصوتي طويل جداً' });

  const duration = Math.max(0, Math.min(600, Math.round(Number(req.body.duration) || 0)));
  const media = await prisma.media.create({ data: { mime, data: buffer, size: buffer.length, duration } });

  return res.json({ url: `/api/media/${media.id}`, duration: media.duration, size: media.size });
});

// رابط المقطع الصوتي — المعرّف عشوائي وغير قابل للتخمين
router.get('/:id', async (req, res) => {
  const media = await prisma.media.findUnique({ where: { id: String(req.params.id) } });
  if (!media) return res.status(404).json({ error: 'الملف غير موجود' });

  res.set('Content-Type', media.mime);
  res.set('Cache-Control', 'public, max-age=31536000, immutable');
  return res.send(Buffer.from(media.data));
});

module.exports = router;
