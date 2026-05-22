import { Router } from 'express';
import { v4 as uuid } from 'uuid';
import db from '../db.js';
import { authMiddleware } from '../middleware/auth.js';
import { learnStyle } from '../utils/ai.js';

const router = Router();

router.get('/', authMiddleware, (req, res) => {
  const items = db.prepare('SELECT * FROM personas WHERE user_id = ? ORDER BY updated_at DESC').all(req.user.id);
  res.json({ items });
});

router.post('/', authMiddleware, (req, res) => {
  const { name, description, tone, keywords } = req.body;
  if (!name) return res.status(400).json({ error: '请输入人设名称' });

  const id = uuid();
  db.prepare('INSERT INTO personas (id, user_id, name, description, tone, keywords) VALUES (?, ?, ?, ?, ?, ?)')
    .run(id, req.user.id, name, description || '', tone || '亲切自然', keywords || '');
  res.json({ id });
});

router.put('/:id', authMiddleware, (req, res) => {
  const p = db.prepare('SELECT * FROM personas WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!p) return res.status(404).json({ error: '人设不存在' });

  const { name, description, tone, keywords } = req.body;
  db.prepare("UPDATE personas SET name = ?, description = ?, tone = ?, keywords = ?, updated_at = datetime('now') WHERE id = ?")
    .run(name ?? p.name, description ?? p.description, tone ?? p.tone, keywords ?? p.keywords, req.params.id);
  res.json({ success: true });
});

router.delete('/:id', authMiddleware, (req, res) => {
  const p = db.prepare('SELECT * FROM personas WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!p) return res.status(404).json({ error: '人设不存在' });
  db.prepare('DELETE FROM personas WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

router.post('/:id/activate', authMiddleware, (req, res) => {
  const p = db.prepare('SELECT * FROM personas WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!p) return res.status(404).json({ error: '人设不存在' });

  db.prepare('UPDATE personas SET is_active = 0 WHERE user_id = ?').run(req.user.id);
  db.prepare('UPDATE personas SET is_active = 1 WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

router.post('/:id/learn-style', authMiddleware, async (req, res) => {
  try {
    const p = db.prepare('SELECT * FROM personas WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
    if (!p) return res.status(404).json({ error: '人设不存在' });

    const { samples } = req.body;
    if (!samples || !samples.trim()) return res.status(400).json({ error: '请粘贴你的过往作品' });

    const profile = await learnStyle(samples, p);
    db.prepare("UPDATE personas SET style_profile = ?, updated_at = datetime('now') WHERE id = ?")
      .run(profile, req.params.id);

    res.json({ profile });
  } catch (err) {
    console.error('Learn style error:', err);
    res.status(500).json({ error: '风格学习失败，请重试' });
  }
});

// Get active persona for current user (used by AI routes)
export function getActivePersona(userId) {
  return db.prepare('SELECT * FROM personas WHERE user_id = ? AND is_active = 1').get(userId);
}

export default router;
