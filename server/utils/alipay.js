import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import crypto from 'crypto';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function readKey(filename) {
  try {
    return fs.readFileSync(path.join(__dirname, '..', filename), 'utf8').trim();
  } catch {
    return '';
  }
}

const config = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'alipay_config.json'), 'utf8'));
const APP_ID = config.appId;
const PRIVATE_KEY = readKey('alipay_app_private_key.pem');
const ALIPAY_PUBLIC_KEY = readKey('alipay_public_key.pem');
const GATEWAY = 'https://openapi.alipay.com/gateway.do';

function sign(params, privateKey) {
  const sign = crypto.createSign('RSA-SHA256');
  sign.update(params);
  return sign.sign(privateKey, 'base64');
}

function verify(params, signature, publicKey) {
  const verify = crypto.createVerify('RSA-SHA256');
  verify.update(params);
  return verify.verify(publicKey, signature, 'base64');
}

// Build sorted key=value string for RSA signing (values MUST NOT be URL-encoded)
function buildSignStr(obj) {
  const keys = Object.keys(obj).filter(k => obj[k] !== undefined && obj[k] !== null && obj[k] !== '');
  keys.sort();
  return keys.map(k => `${k}=${obj[k]}`).join('&');
}

async function request(method, bizContent) {
  const params = {
    app_id: APP_ID,
    method,
    format: 'JSON',
    charset: 'utf-8',
    sign_type: 'RSA2',
    timestamp: new Date().toISOString().replace(/T/, ' ').replace(/\..+/, ''),
    version: '1.0',
    biz_content: JSON.stringify(bizContent),
  };

  const signStr = buildSignStr(params);
  params.sign = sign(signStr, PRIVATE_KEY);

  const body = new URLSearchParams(params).toString();

  const resp = await fetch(GATEWAY, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });

  const text = await resp.text();
  let data;
  try { data = JSON.parse(text); } catch { throw new Error('Alipay response parse error: ' + text); }

  const responseKey = method.replace(/\./g, '_') + '_response';
  const response = data[responseKey] || data;

  if (response.code !== '10000') {
    throw new Error(`Alipay error: ${response.code} - ${response.msg || response.sub_msg || 'unknown'}`);
  }

  return response;
}

export async function createQR(amount, subject, outTradeNo) {
  return request('alipay.trade.precreate', {
    out_trade_no: outTradeNo,
    total_amount: String(amount),
    subject,
    timeout_express: '30m',
  });
}

export async function queryTrade(outTradeNo) {
  return request('alipay.trade.query', {
    out_trade_no: outTradeNo,
  });
}

export function verifySign(notifyParams) {
  const sign = notifyParams.sign;
  const paramsToVerify = buildSignStr(
    Object.fromEntries(
      Object.entries(notifyParams).filter(([k]) => k !== 'sign' && k !== 'sign_type')
    )
  );
  return verify(paramsToVerify, sign, ALIPAY_PUBLIC_KEY);
}

export default { createQR, queryTrade, verifySign };
