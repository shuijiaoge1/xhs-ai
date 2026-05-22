/**
 * Export generated content as a Xiaohongshu-style image card.
 * Uses Canvas to render styled content and downloads as PNG.
 */
export async function exportImageCard({ title, body, hashtags, topic }) {
  const W = 750;
  const pad = 48;
  const cardW = W - pad * 2;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  // Height will be calculated after text measurement
  const ctx = canvas.getContext('2d');

  // Parse content sections
  const titleText = title || topic || '小红书笔记';
  const bodyText = body || '';
  const tagsText = hashtags || '';

  // Helper: measure text height
  function measureLines(text, maxW, font) {
    ctx.font = font;
    const words = text.split('');
    const lines = [];
    let line = '';
    for (const char of words) {
      const test = line + char;
      if (ctx.measureText(test).width > maxW && line) {
        lines.push(line);
        line = char;
      } else {
        line = test;
      }
    }
    if (line) lines.push(line);
    return lines;
  }

  // Layout calculation
  const titleFont = 'bold 36px "PingFang SC", "Microsoft YaHei", sans-serif';
  const bodyFont = '24px "PingFang SC", "Microsoft YaHei", sans-serif';
  const tagFont = '22px "PingFang SC", "Microsoft YaHei", sans-serif';
  const lineH = 40;
  const tagLineH = 36;

  const titleLines = measureLines(titleText, cardW, titleFont);
  const bodyLines = measureLines(bodyText, cardW - 16, bodyFont);
  const tagLines = measureLines(tagsText, cardW, tagFont);
  const hasTags = tagsText.trim().length > 0;

  let y = pad;
  const topY = pad;

  // Title section
  y += 24; // top spacing
  for (const line of titleLines) {
    ctx.font = titleFont;
    ctx.fillStyle = '#1a1a1a';
    ctx.fillText(line, pad, y);
    y += 52;
  }
  y += 12;

  // Divider
  ctx.strokeStyle = '#FF2442';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(pad, y);
  ctx.lineTo(pad + 60, y);
  ctx.stroke();
  y += 24;

  // Body
  for (const line of bodyLines) {
    ctx.font = bodyFont;
    ctx.fillStyle = '#333333';
    ctx.fillText(line, pad + 8, y);
    y += lineH;
  }
  y += 16;

  // Tags
  if (hasTags) {
    ctx.font = tagFont;
    ctx.fillStyle = '#FF2442';
    const tagWords = tagsText.split(/\s+/).filter(Boolean);
    let tagX = pad;
    let tagY = y;
    for (const tag of tagWords) {
      const tw = ctx.measureText(tag).width + 16;
      if (tagX + tw > pad + cardW && tagX > pad) {
        tagX = pad;
        tagY += tagLineH + 8;
      }
      // Background pill
      ctx.fillStyle = '#FFF0F2';
      const pillH = 32;
      const pillY = tagY - 24;
      roundRect(ctx, tagX, pillY, tw, pillH, 16);
      ctx.fill();
      // Text
      ctx.fillStyle = '#FF2442';
      ctx.fillText(tag, tagX + 8, tagY);
      tagX += tw + 10;
    }
    y = tagY + 40;
  }

  y += pad;

  // Set final canvas height (trim excess)
  const totalH = y;
  canvas.height = totalH;

  // Redraw background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, totalH);

  // Top accent bar
  ctx.fillStyle = '#FF2442';
  ctx.fillRect(0, 0, W, 6);

  // Watermark
  ctx.font = '18px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillStyle = '#cccccc';
  ctx.textAlign = 'right';
  ctx.fillText('灵墨AI · 小红书创作助手', W - pad, totalH - 20);
  ctx.textAlign = 'left';

  // Redraw all content
  y = topY + 24;
  for (const line of titleLines) {
    ctx.font = titleFont;
    ctx.fillStyle = '#1a1a1a';
    ctx.fillText(line, pad, y);
    y += 52;
  }
  y += 12;
  ctx.strokeStyle = '#FF2442';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(pad, y);
  ctx.lineTo(pad + 60, y);
  ctx.stroke();
  y += 24;
  for (const line of bodyLines) {
    ctx.font = bodyFont;
    ctx.fillStyle = '#333333';
    ctx.fillText(line, pad + 8, y);
    y += lineH;
  }
  y += 16;
  if (hasTags) {
    ctx.font = tagFont;
    const tagWords = tagsText.split(/\s+/).filter(Boolean);
    let tagX = pad;
    let tagY = y;
    for (const tag of tagWords) {
      const tw = ctx.measureText(tag).width + 16;
      if (tagX + tw > pad + cardW && tagX > pad) {
        tagX = pad;
        tagY += tagLineH + 8;
      }
      ctx.fillStyle = '#FFF0F2';
      const pillH = 32;
      const pillY = tagY - 24;
      roundRect(ctx, tagX, pillY, tw, pillH, 16);
      ctx.fill();
      ctx.fillStyle = '#FF2442';
      ctx.fillText(tag, tagX + 8, tagY);
      tagX += tw + 10;
    }
  }

  // Convert and download
  return new Promise((resolve) => {
    canvas.toBlob((blob) => {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `小红书笔记_${(titleText || topic || 'export').slice(0, 20)}.png`;
      a.click();
      URL.revokeObjectURL(url);
      resolve();
    }, 'image/png');
  });
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

/**
 * Export content as a Markdown file and trigger download.
 */
export function exportMarkdown(content, filename = '小红书笔记') {
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filename.slice(0, 30)}.md`;
  a.click();
  URL.revokeObjectURL(url);
}
