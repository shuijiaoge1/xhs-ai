import { Router } from 'express';
import { v4 as uuid } from 'uuid';
import db from '../db.js';
import { authMiddleware } from '../middleware/auth.js';
import { generateNote, optimizeTitle, generateHashtags, expandOutline, rewriteNote, analysisReport, generateCoverPrompt, checkSensitive, generateCoverImage, adaptMultiPlatform, analyzeCompetitor, deconstructContent, imageToNote, cloneRewrite, batchUnifyImages, generatePackage, generateVideoScript } from '../utils/ai.js';

const router = Router();

function checkCredits(req, res, next) {
  const user = db.prepare('SELECT plan, credits, credit_reset_at FROM users WHERE id = ?').get(req.user.id);
  if (!user) return res.status(404).json({ error: '用户不存在' });

  // Load active persona
  req.activePersona = db.prepare('SELECT * FROM personas WHERE user_id = ? AND is_active = 1').get(req.user.id);

  if (user.plan === 'pro' || user.plan === 'enterprise') {
    // Verify subscription hasn't expired
    const sub = db.prepare("SELECT expires_at FROM subscriptions WHERE user_id = ? AND status = 'active' ORDER BY started_at DESC LIMIT 1").get(req.user.id);
    if (sub && sub.expires_at && sub.expires_at < new Date().toISOString()) {
      db.prepare("UPDATE users SET plan = 'free', credits = 1, credit_reset_at = datetime('now') WHERE id = ?").run(req.user.id);
      req.userPlan = 'free';
      user.plan = 'free';
      user.credits = 1;
      user.credit_reset_at = new Date().toISOString();
      // Fall through to free user credit check below
    } else {
      req.userPlan = user.plan;
      return next();
    }
  }

  // Daily free credit
  const today = new Date().toISOString().slice(0, 10);
  const resetDate = user.credit_reset_at ? user.credit_reset_at.slice(0, 10) : '';
  let credits = user.credits;

  if (resetDate !== today) {
    credits += 1;
    db.prepare('UPDATE users SET credits = ?, credit_reset_at = datetime("now") WHERE id = ?').run(credits, req.user.id);
  }

  if (credits <= 0) {
    const isGuest = req.user.isGuest || (user.email && user.email.startsWith('guest_'));
    return res.status(402).json({
      error: isGuest ? '试用次数已用完，免费注册继续使用' : '免费额度已用完，请升级会员',
      code: 'NO_CREDITS',
      isGuest,
    });
  }

  req.userPlan = user.plan;
  req.shouldDeductCredit = true;

  // Deduct credit only on successful response (not on AI failure)
  const origJson = res.json.bind(res);
  res.json = function (body) {
    if (res.statusCode < 400 && req.shouldDeductCredit) {
      req.shouldDeductCredit = false;
      db.prepare('UPDATE users SET credits = credits - 1 WHERE id = ?').run(req.user.id);
    }
    return origJson(body);
  };
  next();
}

function saveContent(userId, type, input, result) {
  const id = uuid();
  // Try to parse title from result
  const titleMatch = result.match(/【标题】(.+)/);
  const title = titleMatch ? titleMatch[1] : '';
  db.prepare('INSERT INTO contents (id, user_id, type, title, content, input) VALUES (?, ?, ?, ?, ?, ?)')
    .run(id, userId, type, title, result, input);
  return id;
}

router.post('/package', authMiddleware, checkCredits, async (req, res) => {
  try {
    const { topic, style, image, reference } = req.body;
    if (!topic || !topic.trim()) return res.status(400).json({ error: '请输入创作主题' });

    const result = await generatePackage(
      { topic: topic.trim(), style: style || '推荐', imageBase64: image || null, reference: reference || null },
      req.activePersona
    );
    saveContent(req.user.id, 'package', topic, JSON.stringify(result));

    res.json(result);
  } catch (err) {
    console.error('Package generation error:', err);
    res.status(500).json({ error: '一键创作失败，请重试' });
  }
});

router.post('/generate-note', authMiddleware, checkCredits, async (req, res) => {
  try {
    const { topic, style } = req.body;
    if (!topic) return res.status(400).json({ error: '请输入主题' });

    const result = await generateNote(topic, style, req.activePersona);
    const id = saveContent(req.user.id, 'note', topic, result);

    res.json({ id, content: result });
  } catch (err) {
    console.error('AI generate error:', err);
    res.status(500).json({ error: 'AI 生成失败，请重试' });
  }
});

router.post('/optimize-title', authMiddleware, checkCredits, async (req, res) => {
  try {
    const { title } = req.body;
    if (!title) return res.status(400).json({ error: '请输入原标题' });

    const titles = await optimizeTitle(title, req.activePersona);
    saveContent(req.user.id, 'title_optimize', title, titles.join('\n'));

    res.json({ titles });
  } catch (err) {
    console.error('Title optimize error:', err);
    res.status(500).json({ error: '标题优化失败，请重试' });
  }
});

router.post('/generate-hashtags', authMiddleware, checkCredits, async (req, res) => {
  try {
    const { topic } = req.body;
    if (!topic) return res.status(400).json({ error: '请输入主题' });

    const hashtags = await generateHashtags(topic, req.activePersona);
    saveContent(req.user.id, 'hashtags', topic, hashtags.join(' '));

    res.json({ hashtags });
  } catch (err) {
    console.error('Hashtag generate error:', err);
    res.status(500).json({ error: '标签生成失败，请重试' });
  }
});

router.post('/expand-outline', authMiddleware, checkCredits, async (req, res) => {
  try {
    const { outline } = req.body;
    if (!outline) return res.status(400).json({ error: '请输入大纲' });

    const result = await expandOutline(outline, req.activePersona);
    const id = saveContent(req.user.id, 'expand', outline, result);

    res.json({ id, content: result });
  } catch (err) {
    console.error('Expand outline error:', err);
    res.status(500).json({ error: '扩写失败，请重试' });
  }
});

router.post('/rewrite', authMiddleware, checkCredits, async (req, res) => {
  try {
    const { content, style } = req.body;
    if (!content) return res.status(400).json({ error: '请输入要改写的内容' });

    const result = await rewriteNote(content, style, req.activePersona);
    const id = saveContent(req.user.id, 'rewrite', content, result);

    res.json({ id, content: result });
  } catch (err) {
    console.error('Rewrite error:', err);
    res.status(500).json({ error: '改写失败，请重试' });
  }
});

router.post('/analyze', authMiddleware, checkCredits, async (req, res) => {
  try {
    const { content } = req.body;
    if (!content) return res.status(400).json({ error: '请输入要分析的笔记内容' });

    const result = await analysisReport(content, req.activePersona);
    saveContent(req.user.id, 'analysis', content, result);

    res.json({ content: result });
  } catch (err) {
    console.error('Analysis error:', err);
    res.status(500).json({ error: '分析失败，请重试' });
  }
});

router.post('/cover-prompt', authMiddleware, checkCredits, async (req, res) => {
  try {
    const { content } = req.body;
    if (!content) return res.status(400).json({ error: '请输入笔记内容' });

    const result = await generateCoverPrompt(content, req.activePersona);
    saveContent(req.user.id, 'cover_prompt', content, result);

    res.json({ content: result });
  } catch (err) {
    console.error('Cover prompt error:', err);
    res.status(500).json({ error: '生成失败，请重试' });
  }
});

router.post('/generate-cover', authMiddleware, checkCredits, async (req, res) => {
  try {
    const { content } = req.body;
    if (!content) return res.status(400).json({ error: '请输入笔记内容' });

    const result = await generateCoverImage(content, req.activePersona);
    saveContent(req.user.id, 'cover_image', content, JSON.stringify(result));

    res.json(result);
  } catch (err) {
    console.error('Cover image error:', err);
    res.status(500).json({ error: '封面图生成失败，请重试' });
  }
});

// In-memory rate limiter for checkSensitive (10/min per user)
const sensitiveRateLimit = new Map();
const SENSITIVE_LIMIT_WINDOW = 60000;
const SENSITIVE_LIMIT_MAX = 10;

router.post('/check-sensitive', authMiddleware, (req, res, next) => {
  const uid = req.user.id;
  const now = Date.now();
  const entry = sensitiveRateLimit.get(uid);
  if (entry && now - entry.since < SENSITIVE_LIMIT_WINDOW && entry.count >= SENSITIVE_LIMIT_MAX) {
    return res.status(429).json({ error: '审核请求太频繁，请稍后再试' });
  }
  if (!entry || now - entry.since >= SENSITIVE_LIMIT_WINDOW) {
    sensitiveRateLimit.set(uid, { since: now, count: 1 });
  } else {
    entry.count++;
  }
  next();
}, async (req, res) => {
  try {
    const { content } = req.body;
    if (!content) return res.status(400).json({ error: '请输入笔记内容' });

    const persona = db.prepare('SELECT * FROM personas WHERE user_id = ? AND is_active = 1').get(req.user.id);
    const result = await checkSensitive(content, persona);
    saveContent(req.user.id, 'sensitive_check', content, result);

    res.json({ content: result });
  } catch (err) {
    console.error('Sensitive check error:', err);
    res.status(500).json({ error: '检测失败，请重试' });
  }
});

router.post('/multi-platform', authMiddleware, checkCredits, async (req, res) => {
  try {
    const { content } = req.body;
    if (!content) return res.status(400).json({ error: '请输入要改编的内容' });

    const platforms = await adaptMultiPlatform(content, req.activePersona);
    saveContent(req.user.id, 'multi_platform', content, JSON.stringify(platforms));

    res.json({ platforms });
  } catch (err) {
    console.error('Multi-platform error:', err);
    res.status(500).json({ error: '多平台改编失败，请重试' });
  }
});

// Drafts CRUD
router.get('/drafts', authMiddleware, (req, res) => {
  const items = db.prepare('SELECT * FROM drafts WHERE user_id = ? ORDER BY updated_at DESC').all(req.user.id);
  res.json({ items });
});

router.get('/drafts/:id', authMiddleware, (req, res) => {
  const draft = db.prepare('SELECT * FROM drafts WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!draft) return res.status(404).json({ error: '草稿不存在' });
  res.json(draft);
});

router.post('/drafts', authMiddleware, (req, res) => {
  const { title, content, type } = req.body;
  const id = uuid();
  db.prepare('INSERT INTO drafts (id, user_id, title, content, type) VALUES (?, ?, ?, ?, ?)')
    .run(id, req.user.id, title || '未命名草稿', content || '', type || 'note');
  res.json({ id });
});

router.put('/drafts/:id', authMiddleware, (req, res) => {
  const draft = db.prepare('SELECT * FROM drafts WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!draft) return res.status(404).json({ error: '草稿不存在' });

  const { title, content } = req.body;
  db.prepare("UPDATE drafts SET title = ?, content = ?, updated_at = datetime('now') WHERE id = ?")
    .run(title ?? draft.title, content ?? draft.content, req.params.id);
  res.json({ success: true });
});

router.delete('/drafts/batch', authMiddleware, (req, res) => {
  const { ids } = req.body;
  if (!ids || !Array.isArray(ids) || ids.length === 0) {
    return res.status(400).json({ error: '请选择要删除的草稿' });
  }
  const placeholders = ids.map(() => '?').join(',');
  const result = db.prepare(`DELETE FROM drafts WHERE id IN (${placeholders}) AND user_id = ?`).run(...ids, req.user.id);
  res.json({ deleted: result.changes });
});

router.delete('/drafts/:id', authMiddleware, (req, res) => {
  const draft = db.prepare('SELECT * FROM drafts WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!draft) return res.status(404).json({ error: '草稿不存在' });
  db.prepare('DELETE FROM drafts WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

router.post('/competitor-analysis', authMiddleware, checkCredits, async (req, res) => {
  try {
    const { content } = req.body;
    if (!content) return res.status(400).json({ error: '请输入竞品内容' });

    const result = await analyzeCompetitor(content, req.activePersona);
    saveContent(req.user.id, 'competitor', content, result);

    res.json({ content: result });
  } catch (err) {
    console.error('Competitor analysis error:', err);
    res.status(500).json({ error: '分析失败，请重试' });
  }
});

router.post('/deconstruct', authMiddleware, checkCredits, async (req, res) => {
  try {
    const { content } = req.body;
    if (!content) return res.status(400).json({ error: '请输入要拆解的笔记内容' });

    const result = await deconstructContent(content, req.activePersona);
    saveContent(req.user.id, 'deconstruct', content, result);

    res.json({ content: result });
  } catch (err) {
    console.error('Deconstruct error:', err);
    res.status(500).json({ error: '拆解失败，请重试' });
  }
});

router.post('/image-to-note', authMiddleware, checkCredits, async (req, res) => {
  try {
    const { image, style } = req.body;
    if (!image) return res.status(400).json({ error: '请上传图片' });

    // Max 10MB base64
    if (image.length > 15 * 1024 * 1024) {
      return res.status(400).json({ error: '图片太大，请压缩后重试（最大10MB）' });
    }

    const result = await imageToNote(image, style || '推荐', req.activePersona);
    saveContent(req.user.id, 'image_to_note', style || '推荐', result);

    res.json({ content: result });
  } catch (err) {
    console.error('Image-to-note error:', err);
    res.status(500).json({ error: '图片转笔记失败，请重试' });
  }
});

router.post('/clone-rewrite', authMiddleware, checkCredits, async (req, res) => {
  try {
    const { content } = req.body;
    if (!content || content.length < 50) return res.status(400).json({ error: '请输入至少50字的爆款笔记内容' });

    const result = await cloneRewrite(content, req.activePersona);
    saveContent(req.user.id, 'clone_rewrite', content, result);

    res.json({ content: result });
  } catch (err) {
    console.error('Clone-rewrite error:', err);
    res.status(500).json({ error: '克隆改写失败，请重试' });
  }
});

router.post('/batch-unify', authMiddleware, checkCredits, async (req, res) => {
  try {
    const { images, style } = req.body;
    if (!images || !Array.isArray(images) || images.length < 2) {
      return res.status(400).json({ error: '请上传至少2张图片' });
    }
    if (images.length > 9) {
      return res.status(400).json({ error: '最多9张图片' });
    }

    const result = await batchUnifyImages(images, style || 'ins风', req.activePersona);
    saveContent(req.user.id, 'batch_unify', `${images.length}张统一风格`, JSON.stringify(result));

    res.json(result);
  } catch (err) {
    console.error('Batch-unify error:', err);
    res.status(500).json({ error: '批量风格统一失败，请重试' });
  }
});

router.get('/history/:id', authMiddleware, (req, res) => {
  const item = db.prepare('SELECT * FROM contents WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!item) return res.status(404).json({ error: '内容不存在' });
  res.json(item);
});

router.get('/history', authMiddleware, (req, res) => {
  // Cleanup: free users' content older than 7 days
  const user = db.prepare('SELECT plan FROM users WHERE id = ?').get(req.user.id);
  if (user && user.plan === 'free') {
    db.prepare("DELETE FROM contents WHERE user_id = ? AND created_at < datetime('now', '-7 days')").run(req.user.id);
  }

  const { type, search, limit = 20, offset = 0 } = req.query;
  let sql = 'SELECT * FROM contents WHERE user_id = ?';
  let countSql = 'SELECT COUNT(*) as count FROM contents WHERE user_id = ?';
  const params = [req.user.id];
  const countParams = [req.user.id];

  if (type) {
    const clause = ' AND type = ?';
    sql += clause; countSql += clause;
    params.push(type); countParams.push(type);
  }
  if (search) {
    const clause = ' AND (title LIKE ? OR content LIKE ? OR input LIKE ?)';
    const s = `%${search}%`;
    sql += clause; countSql += clause;
    params.push(s, s, s); countParams.push(s, s, s);
  }

  sql += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
  params.push(Number(limit), Number(offset));

  const items = db.prepare(sql).all(...params);
  const total = db.prepare(countSql).get(...countParams);

  res.json({ items, total: total.count });
});

router.delete('/history/:id', authMiddleware, (req, res) => {
  const item = db.prepare('SELECT * FROM contents WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!item) return res.status(404).json({ error: '内容不存在' });

  db.prepare('DELETE FROM contents WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

router.post('/video-script', authMiddleware, checkCredits, async (req, res) => {
  try {
    const { topic, style, duration } = req.body;
    if (!topic) return res.status(400).json({ error: '请输入视频主题' });

    const result = await generateVideoScript({ topic, style: style || '好物推荐', duration: duration || '60秒' }, req.activePersona);
    saveContent(req.user.id, 'video_script', topic, result);

    res.json({ content: result });
  } catch (err) {
    console.error('Video script error:', err);
    res.status(500).json({ error: '视频脚本生成失败，请重试' });
  }
});

export default router;
