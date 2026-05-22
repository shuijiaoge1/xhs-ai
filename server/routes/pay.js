import { Router } from 'express';
import { v4 as uuid } from 'uuid';
import db from '../db.js';
import { authMiddleware } from '../middleware/auth.js';
import { createQR, queryTrade, verifySign } from '../utils/alipay.js';
import { createPayment, verifySign as xhVerifySign } from '../utils/xunhupay.js';

const router = Router();

const PLANS = {
  free: { name: '免费版', price: 0, credits: 10, features: ['每日10次AI生成', '基础模板', '历史记录保存7天'] },
  pro: { name: '专业版', price: 29, credits: -1, features: ['无限AI生成', '全部内容风格', '标题优化', '标签生成', '大纲扩写', '历史记录永久保存'] },
  enterprise: { name: '企业版', price: 99, credits: -1, features: ['专业版全部功能', '专属客户经理', '定制化需求对接', '优先响应通道', '合同与发票支持'] },
};

function activatePlan(userId, plan) {
  const existingSub = db.prepare("SELECT id FROM subscriptions WHERE user_id = ? AND status = 'active'").get(userId);
  if (existingSub) {
    db.prepare("UPDATE subscriptions SET status = 'cancelled' WHERE id = ?").run(existingSub.id);
  }

  const id = uuid();
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

  db.prepare('INSERT INTO subscriptions (id, user_id, plan, status, expires_at) VALUES (?, ?, ?, ?, ?)')
    .run(id, userId, plan, 'active', expiresAt);

  const credits = plan === 'pro' ? 9999 : 99999;
  db.prepare('UPDATE users SET plan = ?, credits = ? WHERE id = ?')
    .run(plan, credits, userId);
}

// Create order record
function createOrder(userId, plan, tradeNo) {
  const id = uuid();
  db.prepare("INSERT INTO orders (id, user_id, plan, trade_no, status, created_at) VALUES (?, ?, ?, ?, 'pending', datetime('now'))")
    .run(id, userId, plan, tradeNo);
  return id;
}

// Admin check via secret key in headers or query
function isAdmin(req) {
  const ADMIN_KEY = process.env.ADMIN_KEY || 'lingmo-admin-2026';
  return req.headers['x-admin-key'] === ADMIN_KEY || req.query.admin_key === ADMIN_KEY;
}

// Alipay personal QR code URL for manual payments
const ALIPAY_QR_URL = 'https://qr.alipay.com/tsx10639osmxccheqbjyo99';

router.get('/plans', (req, res) => {
  res.json({ plans: Object.entries(PLANS).map(([key, val]) => ({ id: key, ...val })) });
});

router.get('/my-subscription', authMiddleware, (req, res) => {
  const sub = db.prepare("SELECT * FROM subscriptions WHERE user_id = ? AND status = 'active' ORDER BY started_at DESC LIMIT 1")
    .get(req.user.id);
  const user = db.prepare('SELECT plan, credits FROM users WHERE id = ?').get(req.user.id);
  res.json({ subscription: sub, plan: user ? user.plan : 'free', credits: user ? user.credits : 0 });
});

// Create payment order and get QR code
router.post('/subscribe', authMiddleware, async (req, res) => {
  const { plan } = req.body;
  if (!PLANS[plan] || plan === 'free') {
    return res.status(400).json({ error: '无效的订阅方案' });
  }

  try {
    const tradeNo = uuid().replace(/-/g, '').substring(0, 28);
    const amount = PLANS[plan].price;
    const subject = `灵墨AI - ${PLANS[plan].name} ${amount}元/月`;

    const result = await createQR(amount, subject, tradeNo);
    const qrCode = result.qrCode || result.qr_code;

    if (qrCode) {
      createOrder(req.user.id, plan, tradeNo);
      return res.json({ success: true, qrCode, tradeNo, amount, plan });
    }

    // Alipay not ready - fallback
    throw new Error('ALIPAY_NOT_READY');
  } catch (err) {
    console.error('Alipay error:', err.message);
    // In production, never fallback to free activation
    if (process.env.NODE_ENV === 'production') {
      return res.status(502).json({ error: '支付服务暂时不可用，请稍后重试' });
    }
    // Dev fallback: direct activate when Alipay is not available
    console.warn('DEV: Alipay not available, using direct activate');
    activatePlan(req.user.id, plan);
    res.json({ success: true, direct: true, plan });
  }
});

// Poll payment status
router.get('/check-payment/:tradeNo', authMiddleware, async (req, res) => {
  try {
    const result = await queryTrade(req.params.tradeNo);

    if (result.tradeStatus === 'TRADE_SUCCESS' || result.trade_status === 'TRADE_SUCCESS') {
      const order = db.prepare('SELECT * FROM orders WHERE trade_no = ?').get(req.params.tradeNo);
      if (order && order.status === 'pending') {
        db.prepare("UPDATE orders SET status = 'paid', paid_at = datetime('now') WHERE trade_no = ?").run(req.params.tradeNo);
        activatePlan(req.user.id, order.plan);
        return res.json({ paid: true, plan: order.plan });
      }
      // If order was already processed, still report success
      if (order && order.status === 'paid') {
        return res.json({ paid: true, plan: order.plan });
      }
    }

    res.json({ paid: false });
  } catch (err) {
    console.error('Check payment error:', err);
    res.json({ paid: false });
  }
});

// Alipay async notify
router.post('/alipay-notify', async (req, res) => {
  try {
    const verified = verifySign(req.body);
    if (!verified) {
      return res.send('fail');
    }

    const tradeNo = req.body.out_trade_no;
    const tradeStatus = req.body.trade_status;

    if (tradeStatus === 'TRADE_SUCCESS') {
      const order = db.prepare('SELECT * FROM orders WHERE trade_no = ? AND status = ?').get(tradeNo, 'pending');
      if (order) {
        db.prepare("UPDATE orders SET status = 'paid', paid_at = datetime('now') WHERE trade_no = ?").run(tradeNo);
        activatePlan(order.user_id, order.plan);
      }
    }

    res.send('success');
  } catch (err) {
    console.error('Notify error:', err);
    res.send('fail');
  }
});

// ========== 虎皮椒支付 ==========

router.post('/xh-subscribe', authMiddleware, async (req, res) => {
  const { plan } = req.body;
  if (!PLANS[plan] || plan === 'free') {
    return res.status(400).json({ error: '无效的订阅方案' });
  }

  const tradeNo = uuid().replace(/-/g, '').substring(0, 28);
  const amount = PLANS[plan].price;
  const title = `灵墨AI - ${PLANS[plan].name}`;

  try {
    const baseUrl = process.env.BASE_URL || 'http://localhost:3000';
    const result = await createPayment({
      orderId: tradeNo,
      amount,
      title,
      attach: JSON.stringify({ userId: req.user.id, plan }),
      notifyUrl: `${baseUrl}/api/pay/xh-notify`,
      returnUrl: `${baseUrl}/dashboard?paid=1`,
    });

    createOrder(req.user.id, plan, tradeNo);

    res.json({
      success: true,
      qrcode: result.qrcodeUrl,
      payUrl: result.payUrl,
      tradeNo,
      amount,
      plan,
    });
  } catch (err) {
    console.error('虎皮椒支付创建失败:', err.message);
    res.status(502).json({ error: '支付服务暂时不可用，请稍后重试' });
  }
});

// 虎皮椒异步通知回调
router.post('/xh-notify', (req, res) => {
  try {
    const params = req.body;
    console.log('虎皮椒回调:', params.trade_order_id, params.status);

    if (!xhVerifySign(params)) {
      console.error('虎皮椒回调签名验证失败');
      return res.send('fail');
    }

    if (params.status === 'OD') {
      const order = db.prepare('SELECT * FROM orders WHERE trade_no = ? AND status = ?').get(params.trade_order_id, 'pending');
      if (order) {
        db.prepare("UPDATE orders SET status = 'paid', paid_at = datetime('now') WHERE trade_no = ?").run(params.trade_order_id);
        activatePlan(order.user_id, order.plan);
        console.log('虎皮椒支付激活:', order.user_id, order.plan);
      }
    }

    res.send('success');
  } catch (err) {
    console.error('虎皮椒回调处理失败:', err);
    res.send('fail');
  }
});

// 轮询支付状态
router.get('/xh-check/:tradeNo', authMiddleware, (req, res) => {
  const order = db.prepare('SELECT * FROM orders WHERE trade_no = ?').get(req.params.tradeNo);
  res.json({ paid: order?.status === 'paid' });
});

// Direct activate (test/dev only — disabled in production)
router.post('/direct-activate', authMiddleware, (req, res) => {
  if (process.env.NODE_ENV === 'production') {
    return res.status(404).json({ error: 'Not found' });
  }
  const { plan } = req.body;
  if (!PLANS[plan] || plan === 'free') {
    return res.status(400).json({ error: '无效的订阅方案' });
  }
  activatePlan(req.user.id, plan);
  res.json({ success: true, plan });
});

// Get Alipay QR code URL for manual payment
router.get('/alipay-qr', (req, res) => {
  res.json({ url: ALIPAY_QR_URL });
});

// Manual payment: user scans QR, pays, enters transaction number
router.post('/subscribe-manual', authMiddleware, (req, res) => {
  const { plan, tradeNo } = req.body;
  if (!PLANS[plan] || plan === 'free') {
    return res.status(400).json({ error: '无效的订阅方案' });
  }
  if (!tradeNo || tradeNo.trim().length < 8) {
    return res.status(400).json({ error: '请输入有效的支付宝交易号' });
  }

  const order = db.prepare('SELECT * FROM orders WHERE trade_no = ?').get(tradeNo.trim());
  if (order) {
    return res.status(400).json({ error: '该交易号已被使用' });
  }

  createOrder(req.user.id, plan, tradeNo.trim());
  res.json({ success: true, message: '支付信息已提交，请等待管理员审核激活' });
});

// Admin: list pending orders
router.get('/admin/pending-orders', (req, res) => {
  if (!isAdmin(req)) return res.status(403).json({ error: '禁止访问' });

  const orders = db.prepare(`
    SELECT o.*, u.email, u.name as nickname
    FROM orders o
    JOIN users u ON o.user_id = u.id
    WHERE o.status = 'pending'
    ORDER BY o.created_at DESC
  `).all();
  res.json({ orders });
});

// Admin: activate an order
router.post('/admin/activate-order', (req, res) => {
  if (!isAdmin(req)) return res.status(403).json({ error: '禁止访问' });

  const { orderId } = req.body;
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
  if (!order) return res.status(400).json({ error: '订单不存在' });
  if (order.status !== 'pending') return res.status(400).json({ error: '订单状态不是待审核' });

  db.prepare("UPDATE orders SET status = 'paid', paid_at = datetime('now') WHERE id = ?").run(orderId);
  activatePlan(order.user_id, order.plan);
  res.json({ success: true, plan: order.plan });
});

// Admin: reject an order
router.post('/admin/reject-order', (req, res) => {
  if (!isAdmin(req)) return res.status(403).json({ error: '禁止访问' });

  const { orderId } = req.body;
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
  if (!order) return res.status(400).json({ error: '订单不存在' });

  db.prepare("UPDATE orders SET status = 'rejected' WHERE id = ?").run(orderId);
  res.json({ success: true });
});

export default router;
