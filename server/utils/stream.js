// SSE streaming helper for AI text generation

export function sseHeaders(res) {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();
}

export function sendToken(res, text) {
  res.write(`data: ${JSON.stringify(text)}\n\n`);
}

export function sendDone(res) {
  res.write('data: [DONE]\n\n');
  res.end();
}

export function sendError(res, message) {
  res.write(`data: ${JSON.stringify({ error: message })}\n\n`);
  res.end();
}

/**
 * Stream an OpenAI-compatible chat completion to SSE response.
 * Calls onComplete callback after streaming finishes (for credit deduction, saving, etc).
 *
 * Options:
 *  - model: override AI model
 *  - messages: chat messages array (can include image_url content for vision models)
 *  - temperature, max_tokens
 *  - apiKey: override API key (defaults to AI_API_KEY)
 *  - baseURL: override base URL (defaults to AI_BASE_URL)
 */
export async function streamCompletion(res, { model, messages, temperature, max_tokens, apiKey, baseURL }, onComplete) {
  sseHeaders(res);

  const key = apiKey || process.env.AI_API_KEY || '';
  const url = (baseURL || process.env.AI_BASE_URL || 'https://api.openai.com/v1') + '/chat/completions';
  const aiModel = model || process.env.AI_MODEL || 'gpt-4o-mini';

  let fullContent = '';

  try {
    const resp = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${key}`,
      },
      body: JSON.stringify({
        model: aiModel,
        messages,
        temperature: temperature ?? 0.9,
        max_tokens: max_tokens ?? 1000,
        stream: true,
      }),
    });

    if (!resp.ok) {
      const err = await resp.text();
      sendError(res, `AI 服务异常 (${resp.status})`);
      return;
    }

    const reader = resp.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || !trimmed.startsWith('data: ')) continue;
        const data = trimmed.slice(6);
        if (data === '[DONE]') continue;

        try {
          const parsed = JSON.parse(data);
          const content = parsed.choices?.[0]?.delta?.content;
          if (content) {
            fullContent += content;
            sendToken(res, content);
          }
        } catch {
          // skip unparseable chunks
        }
      }
    }

    sendDone(res);

    if (onComplete) {
      try { await onComplete(fullContent); } catch (e) { console.error('onComplete error:', e); }
    }
  } catch (err) {
    console.error('Stream error:', err);
    if (!res.writableEnded) {
      sendError(res, err.message || '流式输出中断');
    }
  }
}
