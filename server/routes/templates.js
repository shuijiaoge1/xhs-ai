import { Router } from 'express';
import { v4 as uuid } from 'uuid';
import db from '../db.js';
import { authMiddleware } from '../middleware/auth.js';

const router = Router();

router.get('/', authMiddleware, (req, res) => {
  const items = db.prepare('SELECT * FROM user_templates WHERE user_id = ? ORDER BY updated_at DESC').all(req.user.id);
  res.json({ items });
});

router.post('/', authMiddleware, (req, res) => {
  const { name, content, category } = req.body;
  if (!name) return res.status(400).json({ error: '请输入模板名称' });
  if (!content) return res.status(400).json({ error: '请输入模板内容' });

  const id = uuid();
  db.prepare('INSERT INTO user_templates (id, user_id, name, content, category) VALUES (?, ?, ?, ?, ?)')
    .run(id, req.user.id, name, content, category || '自定义');
  res.json({ id });
});

router.put('/:id', authMiddleware, (req, res) => {
  const t = db.prepare('SELECT * FROM user_templates WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!t) return res.status(404).json({ error: '模板不存在' });

  const { name, content, category } = req.body;
  db.prepare("UPDATE user_templates SET name = ?, content = ?, category = ?, updated_at = datetime('now') WHERE id = ?")
    .run(name ?? t.name, content ?? t.content, category ?? t.category, req.params.id);
  res.json({ success: true });
});

router.delete('/:id', authMiddleware, (req, res) => {
  const t = db.prepare('SELECT * FROM user_templates WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!t) return res.status(404).json({ error: '模板不存在' });
  db.prepare('DELETE FROM user_templates WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

export default router;
