const http = require('http');
const express = require('express');
const cors = require('cors');
const { Server } = require('socket.io');

const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const conversationRoutes = require('./routes/conversations');
const statusRoutes = require('./routes/statuses');
const mediaRoutes = require('./routes/media');
const assistantRoutes = require('./routes/assistant');
const { initRealtime } = require('./realtime');

const app = express();
app.use(cors({ origin: true }));
app.use(express.json({ limit: '8mb' }));

app.get('/api/health', (req, res) => res.json({ status: 'ok', app: 'qurb' }));
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/conversations', conversationRoutes);
app.use('/api/statuses', statusRoutes);
app.use('/api/media', mediaRoutes);
app.use('/api/assistant', assistantRoutes);

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'حدث خطأ في الخادم' });
});

const server = http.createServer(app);
const io = new Server(server, { cors: { origin: true }, maxHttpBufferSize: 8e6 });
app.set('io', io);
initRealtime(io);

const PORT = Number(process.env.PORT) || 4100;
server.listen(PORT, '0.0.0.0', () => console.log(`قُرب API يعمل على المنفذ ${PORT}`));
