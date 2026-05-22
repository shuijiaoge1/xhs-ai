import crypto from 'crypto';

const API_URL = 'https://api.xunhupay.com/payment/do.html';

function getConfig() {
  const appid = process.env.XH_APPID || '';
  const appsecret = process.env.XH_APPSECRET || '';
  if (!appid || !appsecret) throw new Error('虎皮椒未配置，请联系管理员设置XH_APPID和XH_APPSECRET');
  return { appid, appsecret };
}

function generateNonceStr(len = 16) {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let result = '';
  for (let i = 0; i < len; i++) result += chars.charAt(Math.floor(Math.random() * chars.length));
  return result;
}

export function makeSign(params, appsecret) {
  const keys = Object.keys(params).filter(k => k !== 'hash' && params[k] !== '' && params[k] != null).sort();
  const str = keys.map(k => `${k}=${params[k]}`).join('&');
  return crypto.createHash('md5').update(str + appsecret, 'utf8').digest('hex').toLowerCase();
}

export function verifySign(params) {
  const { appsecret } = getConfig();
  const hash = params.hash;
  return makeSign(params, appsecret) === hash;
}

export async function createPayment({ orderId, amount, title, attach, notifyUrl, returnUrl }) {
  const { appid, appsecret } = getConfig();

  const params = {
    version: '1.1',
    appid,
    trade_order_id: orderId,
    total_fee: amount.toFixed(2),
    title: title.replace(/[%]/g, '').slice(0, 42),
    time: Math.floor(Date.now() / 1000),
    notify_url: notifyUrl,
    nonce_str: generateNonceStr(),
  };
  if (returnUrl) params.return_url = returnUrl;
  if (attach) params.attach = attach;

  params.hash = makeSign(params, appsecret);

  const body = new URLSearchParams(params).toString();

  const resp = await fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });

  const data = await resp.json();
  if (data.errcode !== 0) throw new Error(data.errmsg || '支付创建失败');

  return {
    orderId: data.openid,
    payUrl: data.url,           // 移动端 H5
    qrcodeUrl: data.url_qrcode, // PC 扫码
    hash: data.hash,
  };
}
