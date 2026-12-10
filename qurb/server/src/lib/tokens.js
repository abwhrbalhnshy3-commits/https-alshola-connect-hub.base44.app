const jwt = require('jsonwebtoken');

const SECRET = process.env.JWT_SECRET || 'qurb-dev-secret';

const sign = (user) => jwt.sign({ id: user.id }, SECRET, { expiresIn: '60d' });

const verify = (token) => jwt.verify(token, SECRET);

module.exports = { sign, verify };
