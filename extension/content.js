// 灵墨AI · 小红书内容采集 content script

function scrapeXiaohongshu() {
  const result = { title: '', content: '', images: [], url: location.href };

  // Title: try common selectors
  const titleSelectors = [
    '#detail-title', '[class*="title"]', 'h1', '[class*="note"] h1',
    '[data-v-] h1', '.note-content h1', '.interaction-title',
  ];
  for (const sel of titleSelectors) {
    try {
      const el = document.querySelector(sel);
      if (el && el.textContent.trim().length > 2) {
        result.title = el.textContent.trim();
        break;
      }
    } catch {}
  }

  // Content: try common selectors
  const contentSelectors = [
    '#detail-desc', '[class*="desc"]', '.note-text', '[class*="note"] [class*="content"]',
    '[class*="note-scroller"]', 'article', '.note-content',
  ];
  for (const sel of contentSelectors) {
    try {
      const el = document.querySelector(sel);
      if (el && el.textContent.trim().length > 20) {
        result.content = el.textContent.trim().substring(0, 8000);
        break;
      }
    } catch {}
  }

  // Fallback: get all text from the main note area
  if (!result.content) {
    const noteArea = document.querySelector('.note-scroller, article, main, [role="main"]');
    if (noteArea) {
      result.content = noteArea.textContent.trim().substring(0, 8000);
    }
  }

  // Images
  try {
    const imgs = document.querySelectorAll('[class*="note"] img, .swiper-slide img, [class*="slide"] img, article img');
    imgs.forEach(img => {
      if (img.src && img.src.startsWith('http') && !img.src.includes('avatar') && !img.src.includes('icon')) {
        result.images.push(img.src);
      }
    });
  } catch {}

  return result;
}

chrome.runtime.onMessage.addListener((req, sender, sendResponse) => {
  if (req.action === 'scrape') {
    sendResponse(scrapeXiaohongshu());
  }
});
