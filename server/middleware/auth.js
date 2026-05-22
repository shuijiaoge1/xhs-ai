import jwt from 'jsonwebtoken';
import db from '../db.js';

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) throw new Error('JWT_SECRET env var is required');

export function generateToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, isGuest: !!user.isGuest },
    JWT_SECRET,
    { expiresIn: '30d' }
  );
}

// Check and expire subscriptions on every authenticated request
function checkSubscriptionExpiry(userId) {
  const sub = db.prepare("SELECT * FROM subscriptions WHERE user_id = ? AND status = 'active'").get(userId);
  if (sub && sub.expires_at && new Date(sub.expires_at) < new Date()) {
    db.prepare("UPDATE subscriptions SET status = 'expired' WHERE id = ?").run(sub.id);
    db.prepare("UPDATE users SET plan = 'free', credits = 1, credit_reset_at = datetime('now') WHERE id = ? AND plan != 'free'").run(userId);
  }
}

export function authMiddleware(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: '请先登录' });
  }
  try {
    const token = header.split(' ')[1];
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    checkSubscriptionExpiry(decoded.id);
    next();
  } catch {
    return res.status(401).json({ error: '登录已过期，请重新登录' });
  }
}

export function optionalAuth(req, res, next) {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    try {
      req.user = jwt.verify(header.split(' ')[1], JWT_SECRET);
    } catch { /* ignore */ }
  }
  next();
}
