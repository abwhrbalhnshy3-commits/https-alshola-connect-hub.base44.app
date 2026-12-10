const { verify } = require('../lib/tokens');
const prisma = require('../lib/prisma');

module.exports = async function auth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'مطلوب تسجيل الدخول' });

  try {
    const { id } = verify(token);
    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) return res.status(401).json({ error: 'الحساب غير موجود' });
    req.user = user;
    return next();
  } catch (error) {
    return res.status(401).json({ error: 'انتهت الجلسة، سجّل الدخول من جديد' });
  }
};
