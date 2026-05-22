import { Router } from 'express';
import { v4 as uuid } from 'uuid';
import db from '../db.js';
import { authMiddleware } from '../middleware/auth.js';

const router = Router();

router.get('/', authMiddleware, (req, res) => {
  const items = db.prepare('SELECT * FROM favorites WHERE user_id = ? ORDER BY created_at DESC').all(req.user.id);
  res.json({ items });
});

router.post('/', authMiddleware, (req, res) => {
  const { title, content, type } = req.body;
  if (!content) return res.status(400).json({ error: '内容不能为空' });

  const id = uuid();
  db.prepare('INSERT INTO favorites (id, user_id, title, content, type) VALUES (?, ?, ?, ?, ?)')
    .run(id, req.user.id, title || '', content, type || 'note');
  res.json({ id });
});

router.delete('/:id', authMiddleware, (req, res) => {
  const f = db.prepare('SELECT * FROM favorites WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!f) return res.status(404).json({ error: '收藏不存在' });
  db.prepare('DELETE FROM favorites WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

export default router;
