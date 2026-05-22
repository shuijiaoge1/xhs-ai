const BASE = '/api';

function getToken() {
  return localStorage.getItem('token');
}

async function request(path, options = {}) {
  const token = getToken();
  const headers = { 'Content-Type': 'application/json', ...options.headers };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(BASE + path, { ...options, headers });
  let data;
  try {
    data = await res.json();
  } catch {
    data = { error: `请求失败 (${res.status})` };
  }

  if (!res.ok) {
    if (res.status === 401) {
      localStorage.removeItem('token');
    }
    const err = { ...(data && typeof data === 'object' ? data : {}), status: res.status, code: data?.code };
    err.message = err.error || err.message || `请求失败 (${res.status})`;
    throw err;
  }
  return data;
}

/**
 * SSE streaming request. Calls onToken for each text chunk, resolves with full text.
 * @returns {Promise<string>} The accumulated full text
 */
export function streamRequest(path, body, { onToken, signal, timeout = 120000 } = {}) {
  return new Promise((resolve, reject) => {
    // Auto-timeout if no signal provided
    const controller = !signal ? new AbortController() : null;
    const effectiveSignal = signal || controller?.signal;
    const timer = !signal ? setTimeout(() => { reject(new Error('请求超时，请重试')); controller.abort(); }, timeout) : null;

    const token = getToken();
    fetch(BASE + path, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
      signal: effectiveSignal,
    }).then(async (res) => {
      if (timer) clearTimeout(timer);
      if (!res.ok) {
        let errData;
        try { errData = await res.json(); } catch { errData = {}; }
        if (res.status === 401) localStorage.removeItem('token');
        reject({ ...errData, status: res.status, code: errData?.code });
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let fullText = '';
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) { resolve(fullText); break; }

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed || !trimmed.startsWith('data: ')) continue;
          const data = trimmed.slice(6);
          if (data === '[DONE]') { resolve(fullText); return; }

          try {
            const parsed = JSON.parse(data);
            if (parsed.error) { reject(new Error(parsed.error)); return; }
            fullText += parsed;
            if (onToken) onToken(parsed);
          } catch { /* skip */ }
        }
      }
    }).catch(err => { if (timer) clearTimeout(timer); reject(err); });
  });
}

export const api = {
  // Auth
  guest: () => request('/auth/guest', { method: 'POST' }),
  register: (body) => request('/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  login: (body) => request('/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  getMe: () => request('/auth/me'),
  updateMe: (body) => request('/auth/me', { method: 'PATCH', body: JSON.stringify(body) }),
  resendVerification: () => request('/auth/resend-verification', { method: 'POST' }),
  forgotPasswordVerify: (email) => request('/auth/forgot-password/verify', { method: 'POST', body: JSON.stringify({ email }) }),
  forgotPasswordReset: (body) => request('/auth/forgot-password/reset', { method: 'POST', body: JSON.stringify(body) }),

  // AI
  generatePackage: (body) => request('/ai/package', { method: 'POST', body: JSON.stringify(body) }),
  generateNote: (body) => request('/ai/generate-note', { method: 'POST', body: JSON.stringify(body) }),
  optimizeTitle: (body) => request('/ai/optimize-title', { method: 'POST', body: JSON.stringify(body) }),
  generateHashtags: (body) => request('/ai/generate-hashtags', { method: 'POST', body: JSON.stringify(body) }),
  expandOutline: (body) => request('/ai/expand-outline', { method: 'POST', body: JSON.stringify(body) }),
  rewrite: (body) => request('/ai/rewrite', { method: 'POST', body: JSON.stringify(body) }),
  analyze: (body) => request('/ai/analyze', { method: 'POST', body: JSON.stringify(body) }),
  coverPrompt: (body) => request('/ai/cover-prompt', { method: 'POST', body: JSON.stringify(body) }),
  generateCover: (body) => request('/ai/generate-cover', { method: 'POST', body: JSON.stringify(body) }),
  checkSensitive: (body) => request('/ai/check-sensitive', { method: 'POST', body: JSON.stringify(body) }),
  multiPlatform: (body) => request('/ai/multi-platform', { method: 'POST', body: JSON.stringify(body) }),
  getHistory: (params = {}) => {
    const filtered = {};
    if (params.type) filtered.type = params.type;
    if (params.search) filtered.search = params.search;
    if (params.limit) filtered.limit = params.limit;
    if (params.offset) filtered.offset = params.offset;
    const qs = new URLSearchParams(filtered).toString();
    return request('/ai/history' + (qs ? '?' + qs : ''));
  },
  getHistoryItem: (id) => request('/ai/history/' + id),
  deleteHistory: (id) => request('/ai/history/' + id, { method: 'DELETE' }),
  competitorAnalysis: (body) => request('/ai/competitor-analysis', { method: 'POST', body: JSON.stringify(body) }),
  deconstructContent: (body) => request('/ai/deconstruct', { method: 'POST', body: JSON.stringify(body) }),
  cloneRewrite: (body) => request('/ai/clone-rewrite', { method: 'POST', body: JSON.stringify(body) }),
  imageToNote: (body) => request('/ai/image-to-note', { method: 'POST', body: JSON.stringify(body) }),
  batchUnify: (body) => request('/ai/batch-unify', { method: 'POST', body: JSON.stringify(body) }),

  // AI Streaming
  stream: {
    generateNote: (body, callbacks) => streamRequest('/stream/generate-note', body, callbacks),
    expandOutline: (body, callbacks) => streamRequest('/stream/expand-outline', body, callbacks),
    rewrite: (body, callbacks) => streamRequest('/stream/rewrite', body, callbacks),
    cloneRewrite: (body, callbacks) => streamRequest('/stream/clone-rewrite', body, callbacks),
    imageToNote: (body, callbacks) => streamRequest('/stream/image-to-note', body, callbacks),
    analyze: (body, callbacks) => streamRequest('/stream/analyze', body, callbacks),
    deconstruct: (body, callbacks) => streamRequest('/stream/deconstruct', body, callbacks),
    competitorAnalysis: (body, callbacks) => streamRequest('/stream/competitor-analysis', body, callbacks),
    generatePackage: (body, callbacks) => streamRequest('/stream/package', body, callbacks),
    humanize: (body, callbacks) => streamRequest('/stream/humanize', body, callbacks),
    videoScript: (body, callbacks) => streamRequest('/stream/video-script', body, callbacks),
    multiAngle: (body, callbacks) => streamRequest('/stream/multi-angle', body, callbacks),
    commentReply: (body, callbacks) => streamRequest('/stream/comment-reply', body, callbacks),
  },

  // Drafts
  getDrafts: () => request('/ai/drafts'),
  getDraft: (id) => request('/ai/drafts/' + id),
  createDraft: (body) => request('/ai/drafts', { method: 'POST', body: JSON.stringify(body) }),
  updateDraft: (id, body) => request('/ai/drafts/' + id, { method: 'PUT', body: JSON.stringify(body) }),
  deleteDraft: (id) => request('/ai/drafts/' + id, { method: 'DELETE' }),
  deleteDrafts: (ids) => request('/ai/drafts/batch', { method: 'DELETE', body: JSON.stringify({ ids }) }),

  // Payment
  getPlans: () => request('/pay/plans'),
  getMySubscription: () => request('/pay/my-subscription'),
  subscribe: (body) => request('/pay/subscribe', { method: 'POST', body: JSON.stringify(body) }),
  checkPayment: (tradeNo) => request('/pay/check-payment/' + tradeNo),
  getAlipayQrUrl: () => request('/pay/alipay-qr'),
  subscribeManual: (body) => request('/pay/subscribe-manual', { method: 'POST', body: JSON.stringify(body) }),
  xhSubscribe: (body) => request('/pay/xh-subscribe', { method: 'POST', body: JSON.stringify(body) }),
  xhCheckPayment: (tradeNo) => request('/pay/xh-check/' + tradeNo),

  // Personas
  getPersonas: () => request('/personas'),
  createPersona: (body) => request('/personas', { method: 'POST', body: JSON.stringify(body) }),
  updatePersona: (id, body) => request('/personas/' + id, { method: 'PUT', body: JSON.stringify(body) }),
  deletePersona: (id) => request('/personas/' + id, { method: 'DELETE' }),
  activatePersona: (id) => request('/personas/' + id + '/activate', { method: 'POST' }),
  learnStyle: (id, body) => request('/personas/' + id + '/learn-style', { method: 'POST', body: JSON.stringify(body) }),

  // Schedule
  getSchedules: (month) => request('/schedule' + (month ? '?month=' + month : '')),
  getUpcoming: () => request('/schedule/upcoming'),
  getDueSchedules: () => request('/schedule/due'),
  createSchedule: (body) => request('/schedule', { method: 'POST', body: JSON.stringify(body) }),
  updateSchedule: (id, body) => request('/schedule/' + id, { method: 'PUT', body: JSON.stringify(body) }),
  deleteSchedule: (id) => request('/schedule/' + id, { method: 'DELETE' }),
  publishSchedule: (id) => request('/schedule/' + id + '/publish', { method: 'POST' }),
  dismissSchedule: (id) => request('/schedule/' + id + '/dismiss', { method: 'POST' }),

  // Hot topics
  getHotTopics: () => request('/hot-topics'),
  refreshHotTopics: () => request('/hot-topics/refresh', { method: 'POST' }),

  // User templates
  getTemplates: () => request('/templates'),
  createTemplate: (body) => request('/templates', { method: 'POST', body: JSON.stringify(body) }),
  updateTemplate: (id, body) => request('/templates/' + id, { method: 'PUT', body: JSON.stringify(body) }),
  deleteTemplate: (id) => request('/templates/' + id, { method: 'DELETE' }),

  // Favorites
  getFavorites: () => request('/favorites'),
  addFavorite: (body) => request('/favorites', { method: 'POST', body: JSON.stringify(body) }),
  deleteFavorite: (id) => request('/favorites/' + id, { method: 'DELETE' }),

  // Admin
  adminPendingOrders: (key) => request('/pay/admin/pending-orders?admin_key=' + encodeURIComponent(key)),
  adminActivateOrder: (key, orderId) => request('/pay/admin/activate-order', { method: 'POST', body: JSON.stringify({ orderId }), headers: { 'x-admin-key': key } }),
  adminRejectOrder: (key, orderId) => request('/pay/admin/reject-order', { method: 'POST', body: JSON.stringify({ orderId }), headers: { 'x-admin-key': key } }),
};
