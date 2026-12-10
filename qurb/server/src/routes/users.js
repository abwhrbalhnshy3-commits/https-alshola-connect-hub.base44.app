const express = require('express');
const prisma = require('../lib/prisma');
const auth = require('../middleware/auth');
const { publicUser } = require('../lib/serialize');

const router = express.Router();

router.get('/', auth, async (req, res) => {
  const query = String(req.query.q || '').trim();
  const users = await prisma.user.findMany({
    where: {
      id: { not: req.user.id },
      ...(query
        ? { OR: [{ name: { contains: query, mode: 'insensitive' } }, { username: { contains: query, mode: 'insensitive' } }] }
        : {}),
    },
    orderBy: { name: 'asc' },
    take: 30,
  });

  return res.json(users.map(publicUser));
});

module.exports = router;
