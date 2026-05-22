import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { v4 as uuid } from 'uuid';
import db from '../db.js';
import { generateToken, authMiddleware } from '../middleware/auth.js';
import { sendVerificationEmail } from '../utils/mail.js';
import crypto from 'crypto';

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) throw new Error('JWT_SECRET env var is required');
const router = Router();

function generateVerificationToken() {
  return crypto.randomBytes(32).toString('hex');
}

function getClientIp(req) {
  return req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.ip || req.socket.remoteAddress || 'unknown';
}

// Guest auto-login: limited free trial without registration
router.post('/guest', (req, res) => {
  const ip = getClientIp(req);

  const today = new Date().toISOString().slice(0, 10);
  const todayCount = db.prepare(
    "SELECT COUNT(*) as cnt FROM guest_ips WHERE ip = ? AND created_at >= ?"
  ).get(ip, today);

  if (todayCount && todayCount.cnt >= 5) {
    return res.status(429).json({
      error: '今日试用次数已达上限，请注册后继续使用',
      code: 'GUEST_LIMIT',
    });
  }

  const id = uuid();
  db.prepare("INSERT INTO users (id, email, password, name, plan, credits, credit_reset_at) VALUES (?, ?, '', '小红书访客', 'free', 1, datetime('now'))")
    .run(id, `guest_${id}@temp.local`);
  db.prepare('INSERT INTO guest_ips (ip) VALUES (?)').run(ip);

  const token = generateToken({ id, email: `guest_${id}@temp.local`, isGuest: true });
  res.json({ token, user: { id, name: '小红书访客', plan: 'free', credits: 1, isGuest: true } });
});

router.post('/register', (req, res) => {
  const { email, password, name, securityQuestion, securityAnswer } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: '邮箱和密码不能为空' });
  }
  if (password.length < 8 || !/[a-zA-Z]/.test(password) || !/\d/.test(password)) {
    return res.status(400).json({ error: '密码至少8位，需包含字母和数字' });
  }
  if (!securityQuestion || !securityAnswer) {
    return res.status(400).json({ error: '请设置密保问题和答案，用于找回密码' });
  }

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) {
    return res.status(400).json({ error: '该邮箱已注册' });
  }

  // Check if upgrading from guest account
  let guestId = null;
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    try {
      const decoded = jwt.verify(header.split(' ')[1], JWT_SECRET);
      if (decoded.isGuest) {
        guestId = decoded.id;
      }
    } catch {}
  }

  const hash = bcrypt.hashSync(password, 10);
  const displayName = name || email.split('@')[0];

  const answerHash = bcrypt.hashSync(securityAnswer, 10);
  const verifyToken = generateVerificationToken();

  if (guestId) {
    // Upgrade guest account: give 3 credits
    db.prepare("UPDATE users SET email = ?, password = ?, name = ?, credits = 3, security_question = ?, security_answer = ?, verification_token = ?, updated_at = datetime('now') WHERE id = ?")
      .run(email, hash, displayName, securityQuestion, answerHash, verifyToken, guestId);
    const token = generateToken({ id: guestId, email });
    res.json({ token, user: { id: guestId, email, name: displayName, plan: 'free', credits: 3, emailVerified: false } });
  } else {
    const id = uuid();
    db.prepare("INSERT INTO users (id, email, password, name, credits, credit_reset_at, security_question, security_answer, verification_token) VALUES (?, ?, ?, ?, 3, datetime('now'), ?, ?, ?)")
      .run(id, email, hash, displayName, securityQuestion, answerHash, verifyToken);
    const token = generateToken({ id, email });
    res.json({ token, user: { id, email, name: displayName, plan: 'free', credits: 3, emailVerified: false } });
  }

  // Send verification email async (don't block registration)
  sendVerificationEmail(email, verifyToken).catch(err => {
    console.error('Failed to send verification email:', err.message);
  });
});

router.post('/login', (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: '邮箱和密码不能为空' });
  }

  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!user || !bcrypt.compareSync(password, user.password)) {
    return res.status(400).json({ error: '邮箱或密码错误' });
  }

  const token = generateToken(user);
  res.json({
    token,
    user: { id: user.id, email: user.email, name: user.name, plan: user.plan, credits: user.credits, emailVerified: !!user.email_verified }
  });
});

// Forgot password: verify identity via security question
router.post('/forgot-password/verify', (req, res) => {
  const { email } = req.body;
  if (!email) return res.status(400).json({ error: '请输入邮箱' });

  const user = db.prepare('SELECT security_question FROM users WHERE email = ?').get(email);
  if (!user) return res.status(400).json({ error: '该邮箱未注册' });
  if (!user.security_question) return res.status(400).json({ error: '该账号未设置密保问题，请联系客服' });

  res.json({ question: user.security_question });
});

router.post('/forgot-password/reset', (req, res) => {
  const { email, answer, newPassword } = req.body;
  if (!email || !answer || !newPassword) return res.status(400).json({ error: '请填写完整信息' });
  if (newPassword.length < 8 || !/[a-zA-Z]/.test(newPassword) || !/\d/.test(newPassword))
    return res.status(400).json({ error: '新密码至少8位，需包含字母和数字' });

  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!user) return res.status(400).json({ error: '用户不存在' });
  if (!user.security_answer || !bcrypt.compareSync(answer, user.security_answer)) {
    return res.status(400).json({ error: '密保答案错误' });
  }

  const hash = bcrypt.hashSync(newPassword, 10);
  db.prepare('UPDATE users SET password = ? WHERE id = ?').run(hash, user.id);
  res.json({ success: true, message: '密码重置成功，请登录' });
});

// Email verification
router.get('/verify-email', (req, res) => {
  const { token } = req.query;
  if (!token) return res.status(400).send('无效的验证链接');

  const user = db.prepare('SELECT id, email FROM users WHERE verification_token = ?').get(token);
  if (!user) return res.status(400).send('验证链接无效或已过期');

  db.prepare("UPDATE users SET email_verified = 1, verification_token = '' WHERE id = ?").run(user.id);
  res.redirect('/?verified=1');
});

// Resend verification email
router.post('/resend-verification', authMiddleware, (req, res) => {
  const user = db.prepare('SELECT email, email_verified FROM users WHERE id = ?').get(req.user.id);
  if (!user) return res.status(404).json({ error: '用户不存在' });
  if (user.email_verified) return res.status(400).json({ error: '邮箱已验证' });

  const token = generateVerificationToken();
  db.prepare('UPDATE users SET verification_token = ? WHERE id = ?').run(token, req.user.id);

  sendVerificationEmail(user.email, token).then(() => {
    res.json({ success: true, message: '验证邮件已发送，请查收' });
  }).catch(err => {
    console.error('Resend verification failed:', err);
    res.status(500).json({ error: '邮件发送失败，请稍后重试' });
  });
});

router.get('/me', authMiddleware, (req, res) => {
  const user = db.prepare('SELECT id, email, name, plan, credits, email_verified, created_at FROM users WHERE id = ?').get(req.user.id);
  if (!user) return res.status(404).json({ error: '用户不存在' });
  const isGuest = !!req.user.isGuest || (user.email && user.email.startsWith('guest_'));
  res.json({ user: { ...user, emailVerified: !!user.email_verified, isGuest } });
});

router.patch('/me', authMiddleware, (req, res) => {
  const { name } = req.body;
  if (name) {
    db.prepare('UPDATE users SET name = ?, updated_at = datetime("now") WHERE id = ?').run(name, req.user.id);
  }
  const user = db.prepare('SELECT id, email, name, plan, credits FROM users WHERE id = ?').get(req.user.id);
  const isGuest = !!req.user.isGuest || (user.email && user.email.startsWith('guest_'));
  res.json({ user: { ...user, isGuest } });
});

export default router;
