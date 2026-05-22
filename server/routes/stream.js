import { Router } from 'express';
import { v4 as uuid } from 'uuid';
import db from '../db.js';
import { authMiddleware } from '../middleware/auth.js';
import { streamCompletion } from '../utils/stream.js';
import { SYSTEM_PROMPT, STYLE_HINTS, REWRITE_STYLE_HINTS, personaPrompt } from '../utils/prompts.js';

const router = Router();

function checkCredits(req, res, next) {
  const user = db.prepare('SELECT plan, credits, credit_reset_at FROM users WHERE id = ?').get(req.user.id);
  if (!user) return res.status(404).json({ error: '用户不存在' });

  req.activePersona = db.prepare('SELECT * FROM personas WHERE user_id = ? AND is_active = 1').get(req.user.id);

  if (user.plan === 'pro' || user.plan === 'enterprise') {
    const sub = db.prepare("SELECT expires_at FROM subscriptions WHERE user_id = ? AND status = 'active' ORDER BY started_at DESC LIMIT 1").get(req.user.id);
    if (sub && sub.expires_at && sub.expires_at < new Date().toISOString()) {
      db.prepare("UPDATE users SET plan = 'free', credits = 1, credit_reset_at = datetime('now') WHERE id = ? AND plan != 'free'").run(req.user.id);
      req.userPlan = 'free';
      user.plan = 'free';
      user.credits = 1;
      user.credit_reset_at = new Date().toISOString();
    } else {
      req.userPlan = user.plan;
      return next();
    }
  }

  const today = new Date().toISOString().slice(0, 10);
  const resetDate = user.credit_reset_at ? user.credit_reset_at.slice(0, 10) : '';
  let credits = user.credits;

  if (resetDate !== today) {
    credits += 1;
    db.prepare('UPDATE users SET credits = ?, credit_reset_at = datetime("now") WHERE id = ?').run(credits, req.user.id);
  }

  if (credits <= 0) {
    const isGuest = req.user.isGuest || (user.email && user.email.startsWith('guest_'));
    return res.status(402).json({ error: isGuest ? '试用次数已用完，免费注册继续使用' : '免费额度已用完，请升级会员', code: 'NO_CREDITS', isGuest });
  }

  req.userPlan = user.plan;
  req.shouldDeductCredit = true;
  next();
}

function deductCredit(userId) {
  db.prepare('UPDATE users SET credits = credits - 1 WHERE id = ?').run(userId);
}

function saveContent(userId, type, input, result) {
  const id = uuid();
  const titleMatch = result.match(/【标题】(.+)/);
  const title = titleMatch ? titleMatch[1] : '';
  db.prepare('INSERT INTO contents (id, user_id, type, title, content, input) VALUES (?, ?, ?, ?, ?, ?)')
    .run(id, userId, type, title, result, input);
}

// POST /api/stream/generate-note
router.post('/generate-note', authMiddleware, checkCredits, async (req, res) => {
  const { topic, style = '推荐', structure } = req.body;
  if (!topic) return res.status(400).json({ error: '请输入主题' });

  const hint = STYLE_HINTS[style] || STYLE_HINTS['推荐'];
  const persona = req.activePersona;

  let userPrompt = `请根据以下主题，${hint}\n\n主题：${topic}`;
  if (structure) userPrompt = `请严格按照以下内容结构进行创作：\n\n${structure}\n\n主题：${topic}\n风格：${hint}`;

  await streamCompletion(res, {
    messages: [
      { role: 'system', content: personaPrompt(persona) + SYSTEM_PROMPT },
      { role: 'user', content: userPrompt },
    ],
    temperature: 0.9,
    max_tokens: 1000,
  }, async (content) => {
    if (req.shouldDeductCredit) {
      req.shouldDeductCredit = false;
      deductCredit(req.user.id);
    }
    saveContent(req.user.id, 'note', topic, content);
  });
});

// POST /api/stream/expand-outline
router.post('/expand-outline', authMiddleware, checkCredits, async (req, res) => {
  const { outline } = req.body;
  if (!outline) return res.status(400).json({ error: '请输入大纲' });

  const persona = req.activePersona;

  await streamCompletion(res, {
    messages: [
      { role: 'system', content: personaPrompt(persona) + SYSTEM_PROMPT },
      { role: 'user', content: `请将以下大纲扩展为一篇完整的小红书笔记：\n\n${outline}` },
    ],
    temperature: 0.85,
    max_tokens: 1200,
  }, async (content) => {
    if (req.shouldDeductCredit) {
      req.shouldDeductCredit = false;
      deductCredit(req.user.id);
    }
    saveContent(req.user.id, 'expand', outline, content);
  });
});

// POST /api/stream/rewrite
router.post('/rewrite', authMiddleware, checkCredits, async (req, res) => {
  const { content: originalText, style = '全新视角' } = req.body;
  if (!originalText) return res.status(400).json({ error: '请输入要改写的内容' });

  const hint = REWRITE_STYLE_HINTS[style] || REWRITE_STYLE_HINTS['全新视角'];
  const persona = req.activePersona;

  await streamCompletion(res, {
    messages: [
      { role: 'system', content: personaPrompt(persona) + SYSTEM_PROMPT },
      { role: 'user', content: `请${hint}，把以下内容改写为一篇新的小红书笔记：\n\n${originalText}` },
    ],
    temperature: 0.9,
    max_tokens: 1200,
  }, async (content) => {
    if (req.shouldDeductCredit) {
      req.shouldDeductCredit = false;
      deductCredit(req.user.id);
    }
    saveContent(req.user.id, 'rewrite', originalText, content);
  });
});

// POST /api/stream/clone-rewrite
router.post('/clone-rewrite', authMiddleware, checkCredits, async (req, res) => {
  const { content } = req.body;
  if (!content || content.length < 50) return res.status(400).json({ error: '请输入至少50字的爆款笔记内容' });

  const persona = req.activePersona;

  await streamCompletion(res, {
    messages: [
      {
        role: 'system',
        content: personaPrompt(persona) + `你是小红书爆款克隆改写专家。根据用户提供的爆款笔记，做"结构复用+内容重写"，生成一篇全新笔记。

规则：
1. 保留原文的爆款框架（钩子类型、内容节奏、互动方式）
2. 内容100%重写，不能照搬原句
3. 换成全新的例子、场景、产品
4. 保持同样的情绪节奏和感染力
5. 降重率需达到70%以上
6. 输出为完整的小红书笔记格式

输出格式：
【原标题结构】一句话总结原文的钩子和标题套路
【新标题】xxx
【新正文】xxx
【新标签】#xxx #xxx`,
      },
      { role: 'user', content: `请克隆改写以下爆款笔记，保留爆款结构，内容全部重写：\n\n${content}` },
    ],
    temperature: 0.9,
    max_tokens: 1500,
  }, async (fullContent) => {
    if (req.shouldDeductCredit) {
      req.shouldDeductCredit = false;
      deductCredit(req.user.id);
    }
    saveContent(req.user.id, 'clone_rewrite', content, fullContent);
  });
});

// POST /api/stream/image-to-note
router.post('/image-to-note', authMiddleware, checkCredits, async (req, res) => {
  const { image, style = '推荐' } = req.body;
  if (!image) return res.status(400).json({ error: '请上传图片' });
  if (image.length > 15 * 1024 * 1024) {
    return res.status(400).json({ error: '图片太大，请压缩后重试（最大10MB）' });
  }

  const hint = STYLE_HINTS[style] || STYLE_HINTS['推荐'];
  const persona = req.activePersona;

  await streamCompletion(res, {
    model: 'Qwen/Qwen3-VL-30B-A3B-Instruct',
    apiKey: process.env.IMAGE_API_KEY || process.env.AI_API_KEY,
    baseURL: process.env.IMAGE_BASE_URL || 'https://api.siliconflow.cn/v1',
    messages: [
      { role: 'system', content: personaPrompt(persona) + SYSTEM_PROMPT },
      {
        role: 'user',
        content: [
          {
            type: 'image_url',
            image_url: { url: `data:image/jpeg;base64,${image}` },
          },
          {
            type: 'text',
            text: `请分析这张图片的内容，${hint}

要求：
1. 识别图片中的主体（产品/场景/食物/穿搭等）
2. 根据图片氛围生成一篇小红书笔记
3. 标题要有吸引力
4. 正文包含对图片内容的描述
5. 不要编造没有的信息`,
          },
        ],
      },
    ],
    temperature: 0.9,
    max_tokens: 1000,
  }, async (content) => {
    if (req.shouldDeductCredit) {
      req.shouldDeductCredit = false;
      deductCredit(req.user.id);
    }
    saveContent(req.user.id, 'image_to_note', style || '推荐', content);
  });
});

// POST /api/stream/analyze
router.post('/analyze', authMiddleware, checkCredits, async (req, res) => {
  const { content } = req.body;
  if (!content) return res.status(400).json({ error: '请输入要分析的笔记内容' });

  const persona = req.activePersona;

  await streamCompletion(res, {
    messages: [
      {
        role: 'system',
        content: personaPrompt(persona) + `你是小红书爆款内容分析师。分析给定的笔记，给出专业评估报告。输出格式：

【综合评分】X/10分
【爆款潜力】高/中/低
【标题分析】优点和可改进之处
【内容结构】分析结构优劣
【情感调动】情绪引导是否到位
【关键词】使用到的核心关键词
【改进建议】3条具体优化建议`,
      },
      { role: 'user', content: `请分析这篇笔记：\n\n${content}` },
    ],
    temperature: 0.6,
    max_tokens: 800,
  }, async (fullContent) => {
    if (req.shouldDeductCredit) {
      req.shouldDeductCredit = false;
      deductCredit(req.user.id);
    }
    saveContent(req.user.id, 'analysis', content, fullContent);
  });
});

// POST /api/stream/deconstruct
router.post('/deconstruct', authMiddleware, checkCredits, async (req, res) => {
  const { content } = req.body;
  if (!content) return res.status(400).json({ error: '请输入要拆解的笔记内容' });

  const persona = req.activePersona;

  await streamCompletion(res, {
    messages: [
      {
        role: 'system',
        content: personaPrompt(persona) + `你是一位爆款内容分析师。拆解给定的笔记内容，返回结构化分析。用中文回复，按照以下格式输出：

【钩子类型】分析开头用的是什么钩子（痛点共鸣/反常识/数据冲击/故事悬念/身份标签/利益承诺等），好在哪

【内容框架】拆解整篇笔记的结构（例如：痛点引入→产品出场→使用体验→效果对比→购买建议→互动引导）

【情绪节奏】分析情绪起伏：哪里制造焦虑、哪里给希望、哪里建立信任、哪里推动行动

【亮点提取】找出3个最值得学习的地方（具体到句子/写法）

【可复用公式】提炼一个可以直接套用的创作公式

【改进建议】如果有，指出可以优化的地方

【适配建议】如果要用这种风格在${persona ? persona.name || '你' : '你'}的账号上发，怎么调整更好`,
      },
      { role: 'user', content },
    ],
    temperature: 0.7,
    max_tokens: 2000,
  }, async (fullContent) => {
    if (req.shouldDeductCredit) {
      req.shouldDeductCredit = false;
      deductCredit(req.user.id);
    }
    saveContent(req.user.id, 'deconstruct', content, fullContent);
  });
});

// POST /api/stream/competitor-analysis
router.post('/competitor-analysis', authMiddleware, checkCredits, async (req, res) => {
  const { content } = req.body;
  if (!content) return res.status(400).json({ error: '请输入竞品内容' });

  const persona = req.activePersona;

  await streamCompletion(res, {
    messages: [
      {
        role: 'system',
        content: personaPrompt(persona) + `你是小红书竞品分析专家。分析竞争对手的内容，找出他们的成功规律和你可用的策略。

输出格式：
【竞品定位】分析对方的账号定位和人设
【爆款规律】对方爆款内容的3个共同特征
【标题套路】对方常用的标题模式和关键词
【发布时间】推测最佳发布时段
【内容缺口】对方没覆盖但你有机可趁的方向（3个）
【可借鉴策略】3条具体可行的策略建议`,
      },
      { role: 'user', content: `请分析这个竞品的内容：\n\n${content}` },
    ],
    temperature: 0.7,
    max_tokens: 2000,
  }, async (fullContent) => {
    if (req.shouldDeductCredit) {
      req.shouldDeductCredit = false;
      deductCredit(req.user.id);
    }
    saveContent(req.user.id, 'competitor', content, fullContent);
  });
});

// POST /api/stream/package
router.post('/package', authMiddleware, checkCredits, async (req, res) => {
  const { topic, style = '推荐', image, reference } = req.body;
  if (!topic || !topic.trim()) return res.status(400).json({ error: '请输入创作主题' });

  const styleHint = STYLE_HINTS[style] || STYLE_HINTS['推荐'];
  const persona = req.activePersona;

  let imageDesc = '';
  if (image) {
    const apiKey = process.env.IMAGE_API_KEY || process.env.AI_API_KEY || '';
    const baseURL = process.env.IMAGE_BASE_URL || 'https://api.siliconflow.cn/v1';
    try {
      const descRes = await fetch(`${baseURL}/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiKey}` },
        body: JSON.stringify({
          model: 'Qwen/Qwen3-VL-30B-A3B-Instruct',
          messages: [
            { role: 'system', content: '用一句话中文描述图片主体内容，20字以内。' },
            { role: 'user', content: '描述这张图' },
          ],
          max_tokens: 100,
        }),
      });
      const data = await descRes.json();
      imageDesc = data.choices?.[0]?.message?.content?.trim() || '';
    } catch (e) { console.error('Vision description failed:', e.message); }
  }

  let userPrompt = `请为以下主题生成一套完整的小红书笔记：\n\n主题：${topic}\n风格：${styleHint}`;
  if (imageDesc) userPrompt += `\n配图内容：${imageDesc}`;
  if (reference) userPrompt += `\n\n参考以下爆款的风格和结构：\n${reference}`;
  userPrompt += '\n\n输出完整笔记包：';

  await streamCompletion(res, {
    messages: [
      {
        role: 'system',
        content: personaPrompt(persona) + `你是小红书爆款创作专家。根据用户主题，一次性生成完整笔记包。

输出格式（严格按以下顺序）：
【标题】
xxx（1个最佳标题）
【正文】
xxx（200-500字，含emoji和互动引导）
【标签】
#xxx #xxx #xxx（5-8个标签）

规则：口语化、emoji适量、段落短、有干货、标题抓眼球`,
      },
      { role: 'user', content: userPrompt },
    ],
    temperature: 0.9,
    max_tokens: 1200,
  }, async (fullContent) => {
    if (req.shouldDeductCredit) {
      req.shouldDeductCredit = false;
      deductCredit(req.user.id);
    }
    saveContent(req.user.id, 'package', topic, fullContent);
  });
});

// POST /api/stream/video-script
router.post('/video-script', authMiddleware, checkCredits, async (req, res) => {
  const { topic, style = '好物推荐', duration = '60秒' } = req.body;
  if (!topic) return res.status(400).json({ error: '请输入视频主题' });

  const persona = req.activePersona;

  await streamCompletion(res, {
    messages: [
      {
        role: 'system',
        content: personaPrompt(persona) + `你是小红书短视频脚本创作专家。根据用户主题，生成短视频拍摄脚本。

输出格式（严格按以下顺序）：

【标题】xxx（抓眼球的视频标题，含emoji，15字以内）

【视频时长】约${duration}

【钩子·0-3秒】xxx（开头的第一句话或画面，制造好奇心/痛点/反差，让用户停下来）

【分镜脚本】
| 时间 | 画面 | 口播 | 字幕 |
|------|------|------|------|
| 0-3s | xxx | xxx | xxx |
| 3-8s | xxx | xxx | xxx |
...（按时间分段，覆盖全部时长，至少5段）

【BGM建议】推荐1-2首适合的音乐风格或具体歌曲

【特效提示】什么位置加特效/转场

【片尾CTA】引导点赞/收藏/评论的一句话

【封面建议】封面图的构图和文字建议

规则：
1. 分镜至少分5-8个段落
2. 画面描述要具体（机位、动作、道具）
3. 口播语言要口语化、有节奏感
4. 字幕标注重点加粗词`,
      },
      { role: 'user', content: `请为以下主题生成短视频脚本：\n\n主题：${topic}\n风格：${style}\n目标时长：${duration}` },
    ],
    temperature: 0.9,
    max_tokens: 2000,
  }, async (fullContent) => {
    if (req.shouldDeductCredit) {
      req.shouldDeductCredit = false;
      deductCredit(req.user.id);
    }
    saveContent(req.user.id, 'video_script', topic, fullContent);
  });
});

// POST /api/stream/humanize
router.post('/humanize', authMiddleware, checkCredits, async (req, res) => {
  const { content } = req.body;
  if (!content) return res.status(400).json({ error: '请输入要去AI味的文本' });

  await streamCompletion(res, {
    messages: [
      {
        role: 'system',
        content: `你是"去AI味"文案润色专家。你的唯一任务：把输入的文字改得更像真人写的，去掉AI痕迹。

改写规则（严格遵守）：
1. 删除所有AI标志词："首先/其次/再次/最后"、"值得注意的是"、"综上所述"、"总而言之"、"不可否认"、"毋庸置疑"
2. 加入口语语气词：嘛、呢、呀、哦、哈、啦、呗、说实话、讲真
3. 句子长短交替，偶尔用2-3个字的短句，像真人在聊天
4. 打破过分整齐的排比和对仗，让它参差不齐
5. 成语密度降到最低，用大白话替代四字成语
6. 保留原文的核心信息和结构，只改表达方式
7. emoji数量和位置不变
8. 字数与原文基本一致
9. 不要用"【】"包裹任何内容

重要：不要改变原文的主题、观点和信息量。只做"语气翻译"：从AI书面语 → 真人聊天语。直接输出改写后的文本，不要加任何说明。`,
      },
      { role: 'user', content: `帮我把这段文案去AI味：\n\n${content}` },
    ],
    temperature: 0.9,
    max_tokens: Math.max(800, Math.ceil(content.length * 1.2 / 4)),
  }, async (fullContent) => {
    if (req.shouldDeductCredit) {
      req.shouldDeductCredit = false;
      deductCredit(req.user.id);
    }
    saveContent(req.user.id, 'humanize', content.slice(0, 100), fullContent);
  });
});

// POST /api/stream/comment-reply
router.post('/comment-reply', authMiddleware, checkCredits, async (req, res) => {
  const { postContent, comment } = req.body;
  if (!comment) return res.status(400).json({ error: '请输入粉丝评论' });

  await streamCompletion(res, {
    messages: [
      {
        role: 'system',
        content: `你是小红书评论区运营专家。根据博主帖子和粉丝评论，生成3种风格的回复选项。

输出格式：
【友好亲切】
xxx（温和友好的回复，拉近距离）

【幽默调皮】
xxx（轻松幽默的回复，增加亲切感）

【专业走心】
xxx（认真走心的回复，展现专业度）

规则：
- 每种回复15-50字
- 符合小红书社区氛围
- 适当使用emoji
- 称呼对方用"宝""姐妹"等亲切称呼`,
      },
      { role: 'user', content: `帖子内容：${postContent || '（未提供）'}\n\n粉丝评论：${comment}\n\n请生成3种风格的回复。` },
    ],
    temperature: 0.85,
    max_tokens: 500,
  }, async (fullContent) => {
    if (req.shouldDeductCredit) {
      req.shouldDeductCredit = false;
      deductCredit(req.user.id);
    }
    saveContent(req.user.id, 'comment_reply', comment, fullContent);
  });
});

// POST /api/stream/multi-angle
router.post('/multi-angle', authMiddleware, checkCredits, async (req, res) => {
  const { topic, style = '推荐', structure } = req.body;
  if (!topic) return res.status(400).json({ error: '请输入创作主题' });

  const persona = req.activePersona;
  const angles = ['教程向', '测评向', '故事向'];
  const results = [];

  const structureGuidance = structure ? `\n\n【内容结构要求】请严格遵循以下结构来组织每篇笔记：\n${structure}` : '';

  await streamCompletion(res, {
    messages: [
      {
        role: 'system',
        content: personaPrompt(persona) + `你是小红书多角度创作专家。根据用户的一个主题，用3种不同角度分别写一篇完整笔记。

输出格式（严格按以下顺序）：
【教程向·实用干货】
标题：xxx
正文：xxx（含emoji和互动引导）
标签：#xxx #xxx

【测评向·真实体验】
标题：xxx
正文：xxx（含emoji和互动引导）
标签：#xxx #xxx

【故事向·情感共鸣】
标题：xxx
正文：xxx（含emoji和互动引导）
标签：#xxx #xxx

要求：
- 每篇250-400字，内容完全不同
- 教程向突出步骤和知识点
- 测评向突出真实体验和优缺点
- 故事向突出情感和场景`,
      },
      { role: 'user', content: `主题：${topic}\n风格：${style}${structureGuidance}\n\n请用3种角度分别写一篇小红书笔记。` },
    ],
    temperature: 0.95,
    max_tokens: 2500,
  }, async (fullContent) => {
    if (req.shouldDeductCredit) {
      req.shouldDeductCredit = false;
      deductCredit(req.user.id);
    }
    saveContent(req.user.id, 'multi_angle', topic, fullContent);
  });
});

export default router;
