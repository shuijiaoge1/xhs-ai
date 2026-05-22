import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import compression from 'compression';
import path from 'path';
import { fileURLToPath } from 'url';
import authRoutes from './routes/auth.js';
import aiRoutes from './routes/ai.js';
import streamRoutes from './routes/stream.js';
import payRoutes from './routes/pay.js';
import personaRoutes from './routes/personas.js';
import scheduleRoutes from './routes/schedule.js';
import templatesRoutes from './routes/templates.js';
import favoritesRoutes from './routes/favorites.js';
import { optionalAuth } from './middleware/auth.js';
import db, { getDb } from './db.js';
import { seedHotTopics, startHotTopicRefresh, refreshHotTopicsFromAPI } from './seed.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;

// Compression — gzip before all responses
app.use(compression());

// Security headers
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  strictTransportSecurity: false,
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'data:', 'https:', 'http:'],
      connectSrc: ["'self'", 'https:', 'http:'],
      upgradeInsecureRequests: null,
    },
  },
}));

app.use(cors());
app.use(express.json({ limit: '20mb' }));

// Rate limiting
const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 min
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: '请求太频繁，请稍后再试' },
});

const apiLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 min
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'AI 请求太频繁，请稍后再试' },
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 min
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: '操作太频繁，请稍后再试' },
});

// Apply rate limits
app.use('/api/', generalLimiter);
app.use('/api/ai', apiLimiter);
app.use('/api/stream', apiLimiter);
app.use('/api/auth', authLimiter);

// Auth routes
app.use('/api/auth', authRoutes);

// AI routes (protected)
app.use('/api/ai', aiRoutes);

// AI streaming routes (protected)
app.use('/api/stream', streamRoutes);

// Payment routes
app.use('/api/pay', payRoutes);

// Persona routes
app.use('/api/personas', personaRoutes);

// Schedule routes
app.use('/api/schedule', scheduleRoutes);

// User templates routes
app.use('/api/templates', templatesRoutes);

// Favorites routes
app.use('/api/favorites', favoritesRoutes);

// Hot topics (public) — real data from 千帆 API if configured, else curated
app.get('/api/hot-topics', optionalAuth, (req, res) => {
  const topics = db.prepare('SELECT * FROM hot_topics ORDER BY heat DESC LIMIT 20').all();
  const last = db.prepare('SELECT MAX(created_at) as t FROM hot_topics').get();
  // Derive source from actual data: qianfan topics have "实时" in source field
  const source = topics.length > 0 && topics[0].source?.includes('实时') ? 'qianfan' : (topics[0]?.source === 'ai' ? 'ai' : 'curated');
  res.json({ topics, updatedAt: last?.t || null, source });
});

// Refresh hot topics — fetches real data from 千帆 API, falls back to curated
app.post('/api/hot-topics/refresh', optionalAuth, async (req, res) => {
  try {
    const lastUpdate = db.prepare('SELECT MAX(created_at) as t FROM hot_topics').get();
    if (lastUpdate && lastUpdate.t) {
      const lastDate = new Date(lastUpdate.t);
      const minsAgo = (Date.now() - lastDate.getTime()) / 60000;
      if (minsAgo < 10) return res.json({ message: `${Math.round(minsAgo)}分钟前已更新，请稍后再试`, topics: [] });
    }

    const result = await refreshHotTopicsFromAPI();
    const topics = db.prepare('SELECT * FROM hot_topics ORDER BY heat DESC LIMIT 20').all();
    res.json({ message: `热门话题已刷新（${result.source === 'qianfan' ? '实时数据' : '精选数据'}）`, topics, source: result.source });
  } catch (err) {
    console.error('Refresh hot topics error:', err);
    res.status(500).json({ error: '刷新失败' });
  }
});

// Global error handler
app.use((err, req, res, _next) => {
  console.error('Unhandled error:', err);
  const status = err.status || 500;
  const message = status === 500 ? '服务器内部错误' : (err.message || '请求失败');
  res.status(status).json({ error: message });
});

// Serve frontend in production
const clientDist = path.join(__dirname, '..', 'client', 'dist');
app.use(express.static(clientDist));
app.get('*', (req, res) => {
  if (!req.path.startsWith('/api')) {
    res.sendFile(path.join(clientDist, 'index.html'));
  }
});

getDb().then(() => {
  seedHotTopics();
  startHotTopicRefresh();

  app.listen(PORT, () => {
    console.log(`灵墨AI服务启动: http://localhost:${PORT}`);
  });
});

export default app;
