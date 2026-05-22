// 灵墨AI · 一键拆解 popup

const API_BASE = 'http://8.136.181.162:3000/api';
let scrapedData = null;
let deconstructResult = null;

async function getToken() {
  const result = await chrome.storage.local.get('lingmo_token');
  return result.lingmo_token;
}

async function saveToken(token) {
  await chrome.storage.local.set({ lingmo_token: token });
}

async function clearToken() {
  await chrome.storage.local.remove('lingmo_token');
}

function setStatus(html, className) {
  const el = document.getElementById('status');
  el.innerHTML = html;
  el.className = 'status ' + className;
}

function showResults(data) {
  const area = document.getElementById('results-area');
  // Parse deconstruct result - AI returns markdown with sections
  const content = data.content || '';
  const sections = content.split(/(?=#+ |## +|🔍|📌|🎣|🏗|💡)/);

  let html = '<div class="result-card">';
  html += '<h3>🔬 拆解结果</h3>';
  html += `<div class="content">${content.replace(/\n/g, '<br>')}</div>`;
  html += '</div>';

  area.innerHTML = html;
  document.getElementById('draft-btn').style.display = 'block';
}

// Check page
async function checkPage() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const url = tab.url || '';
  const badge = document.getElementById('page-badge');
  const preview = document.getElementById('preview-hint');
  if (url.includes('xiaohongshu.com')) {
    badge.textContent = '小红书';
    badge.className = 'badge badge-green';
    preview.textContent = '已检测到小红书笔记页面，点击下方按钮即可拆解';
    return true;
  } else {
    badge.textContent = '非小红书页面';
    badge.className = 'badge badge-yellow';
    preview.textContent = '请在 xiaohongshu.com 打开一篇笔记后再使用';
    return false;
  }
}

// Init
async function init() {
  const token = await getToken();
  if (token) {
    document.getElementById('section-setup').classList.remove('active');
    document.getElementById('section-main').classList.add('active');
    checkPage();
  } else {
    document.getElementById('section-setup').classList.add('active');
    document.getElementById('section-main').classList.remove('active');
  }
}

// Save token
document.getElementById('save-token-btn').addEventListener('click', async () => {
  const token = document.getElementById('token-input').value.trim();
  const el = document.getElementById('setup-status');
  if (!token) {
    el.innerHTML = '<div class="status status-error" style="margin-top:8px;">请输入Token</div>';
    return;
  }
  try {
    const res = await fetch(API_BASE + '/auth/me', {
      headers: { 'Authorization': 'Bearer ' + token },
    });
    if (res.ok) {
      await saveToken(token);
      init();
    } else {
      el.innerHTML = '<div class="status status-error" style="margin-top:8px;">Token无效，请重新复制</div>';
    }
  } catch {
    el.innerHTML = '<div class="status status-error" style="margin-top:8px;">无法连接灵墨AI，请检查网络或确认服务已启动</div>';
  }
});

// Analyze button
document.getElementById('analyze-btn').addEventListener('click', async () => {
  const btn = document.getElementById('analyze-btn');
  const token = await getToken();
  const area = document.getElementById('results-area');
  area.innerHTML = '';

  // Scrape
  setStatus('<span class="spinner"></span> 正在采集笔记内容...', 'status-loading');
  btn.disabled = true;

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  try {
    const response = await chrome.tabs.sendMessage(tab.id, { action: 'scrape' });
    scrapedData = response && (response.title || response.content)
      ? response
      : { title: tab.title || '', content: '', url: tab.url };

    document.getElementById('preview-hint').textContent =
      (scrapedData.title || '无标题') + (scrapedData.content ? '\n' + scrapedData.content.substring(0, 80) + '...' : '');
  } catch {
    scrapedData = { title: tab.title || '', content: '', url: tab.url };
    document.getElementById('preview-hint').textContent = '⚠️ 内容抓取有限，将使用页面标题分析';
  }

  if (!scrapedData.content || scrapedData.content.length < 50) {
    setStatus('⚠️ 笔记内容太少，请确认打开的是单篇笔记详情页', 'status-error');
    btn.disabled = false;
    return;
  }

  // Deconstruct
  setStatus('<span class="spinner"></span> AI 正在拆解爆款逻辑...', 'status-loading');
  try {
    const res = await fetch(API_BASE + '/ai/deconstruct', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + token,
      },
      body: JSON.stringify({ content: scrapedData.title + '\n\n' + scrapedData.content }),
    });
    const data = await res.json();
    if (!res.ok) throw data;

    deconstructResult = data.content || data;
    showResults({ content: deconstructResult });
    setStatus('✅ 拆解完成！', 'status-success');
  } catch (err) {
    setStatus('❌ ' + (err.message || err.error || '拆解失败'), 'status-error');
  }
  btn.disabled = false;
});

// Save to draft
document.getElementById('draft-btn').addEventListener('click', async () => {
  const token = await getToken();
  const btn = document.getElementById('draft-btn');
  btn.disabled = true;

  try {
    const draft = {
      title: scrapedData.title || '未命名采集',
      content: '原笔记内容:\n' + (scrapedData.content || '') + '\n\n---\n\n拆解分析:\n' + deconstructResult,
      type: 'deconstruct',
    };
    const res = await fetch(API_BASE + '/ai/drafts', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + token,
      },
      body: JSON.stringify(draft),
    });
    if (res.ok) {
      setStatus('✅ 已保存到灵墨AI草稿箱', 'status-success');
    } else {
      const d = await res.json();
      throw d;
    }
  } catch (err) {
    setStatus('❌ ' + (err.message || '保存失败'), 'status-error');
  }
  btn.disabled = false;
});

// Reset
document.getElementById('reset-btn').addEventListener('click', async () => {
  await clearToken();
  init();
});

init();
