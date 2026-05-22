import { Router } from 'express';
import { v4 as uuid } from 'uuid';
import db from '../db.js';
import { authMiddleware } from '../middleware/auth.js';

const router = Router();

// Get all scheduled items (with optional month filter)
router.get('/', authMiddleware, (req, res) => {
  const { month } = req.query;
  let sql = 'SELECT * FROM schedule WHERE user_id = ?';
  const params = [req.user.id];

  if (month) {
    sql += " AND scheduled_date LIKE ?";
    params.push(month + '%');
  }

  const items = db.prepare(sql + ' ORDER BY scheduled_date ASC, scheduled_time ASC').all(...params);
  res.json({ items });
});

// Get upcoming (next 7 days)
router.get('/upcoming', authMiddleware, (req, res) => {
  const items = db.prepare(
    "SELECT * FROM schedule WHERE user_id = ? AND scheduled_date >= date('now') AND status = 'scheduled' ORDER BY scheduled_date ASC, scheduled_time ASC LIMIT 10"
  ).all(req.user.id);
  res.json({ items });
});

// Get due items (now or past, not yet published, not yet dismissed)
router.get('/due', authMiddleware, (req, res) => {
  const now = new Date();
  const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

  const items = db.prepare(
    "SELECT * FROM schedule WHERE user_id = ? AND status = 'scheduled' AND (scheduled_date < ? OR (scheduled_date = ? AND scheduled_time <= ?)) AND notified = 0 ORDER BY scheduled_date ASC, scheduled_time ASC"
  ).all(req.user.id, dateStr, dateStr, timeStr);

  // Don't auto-mark - only mark when user explicitly dismisses

  const emojis = ['🔥', '⏰', '📣', '🎯', '💡', '✨', '🚀', '🎉'];
  const templates = [
    '现在该发啦！好内容不等人，瞄准你的粉丝活跃时间，一键发出去～',
    '别犹豫了，这条笔记今天最适合发！打开小红书，复制粘贴就完事～',
    '你的粉丝正在刷手机等你呢！这条笔记现在发，正好赶上黄金时段～',
    '万事俱备，只差发布！内容已经帮你润色好了，现在就动动手指发出去吧～',
  ];

  const reminders = items.map((item, i) => ({
    ...item,
    reminder: `${emojis[i % emojis.length]} ${templates[i % templates.length]}`,
  }));

  res.json({ items: reminders, count: reminders.length });
});

// Create schedule
router.post('/', authMiddleware, (req, res) => {
  const { title, content, platform, scheduledDate, scheduledTime, status } = req.body;
  if (!title || !scheduledDate) return res.status(400).json({ error: '标题和日期不能为空' });

  const id = uuid();
  db.prepare('INSERT INTO schedule (id, user_id, title, content, platform, scheduled_date, scheduled_time, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .run(id, req.user.id, title, content || '', platform || '小红书', scheduledDate, scheduledTime || '09:00', status || 'scheduled');
  res.json({ id });
});

// Update schedule
router.put('/:id', authMiddleware, (req, res) => {
  const s = db.prepare('SELECT * FROM schedule WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!s) return res.status(404).json({ error: '排期不存在' });

  const { title, content, platform, scheduledDate, scheduledTime, status } = req.body;
  db.prepare("UPDATE schedule SET title = ?, content = ?, platform = ?, scheduled_date = ?, scheduled_time = ?, status = ?, notified = 0, updated_at = datetime('now') WHERE id = ?")
    .run(
      title ?? s.title, content ?? s.content, platform ?? s.platform,
      scheduledDate ?? s.scheduled_date, scheduledTime ?? s.scheduled_time,
      status ?? s.status, req.params.id
    );
  res.json({ success: true });
});

// Delete schedule
router.delete('/:id', authMiddleware, (req, res) => {
  const s = db.prepare('SELECT * FROM schedule WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!s) return res.status(404).json({ error: '排期不存在' });
  db.prepare('DELETE FROM schedule WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

// Mark as published
router.post('/:id/publish', authMiddleware, (req, res) => {
  const s = db.prepare('SELECT * FROM schedule WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!s) return res.status(404).json({ error: '排期不存在' });
  db.prepare("UPDATE schedule SET status = 'published' WHERE id = ?").run(req.params.id);
  res.json({ success: true });
});

// Dismiss notification (mark as notified without publishing)
router.post('/:id/dismiss', authMiddleware, (req, res) => {
  const s = db.prepare('SELECT * FROM schedule WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!s) return res.status(404).json({ error: '排期不存在' });
  db.prepare('UPDATE schedule SET notified = 1 WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

export default router;
