import OpenAI from 'openai';
import { SYSTEM_PROMPT, STYLE_HINTS, REWRITE_STYLE_HINTS, personaPrompt } from './prompts.js';

function getClient() {
  const apiKey = process.env.AI_API_KEY || '';
  const baseURL = process.env.AI_BASE_URL || 'https://api.openai.com/v1';
  if (!apiKey) throw new Error('AI服务未配置，请联系管理员设置AI_API_KEY');
  return new OpenAI({ apiKey, baseURL });
}

export async function generateNote(topic, style = '推荐', persona = null) {
  const client = getClient();
  const model = process.env.AI_MODEL || 'gpt-4o-mini';

  const hint = STYLE_HINTS[style] || STYLE_HINTS['推荐'];

  const completion = await client.chat.completions.create({
    model,
    messages: [
      { role: 'system', content: personaPrompt(persona) + SYSTEM_PROMPT },
      { role: 'user', content: `请根据以下主题，${hint}\n\n主题：${topic}` }
    ],
    temperature: 0.9,
    max_tokens: 1000,
  });

  return completion.choices[0].message.content;
}

export async function optimizeTitle(originalTitle, persona = null) {
  const client = getClient();
  const model = process.env.AI_MODEL || 'gpt-4o-mini';

  const completion = await client.chat.completions.create({
    model,
    messages: [
      { role: 'system', content: personaPrompt(persona) + '你是小红书标题优化专家。给定一个标题，生成5个更有吸引力的版本。每个版本都加上emoji。输出格式：每行一个标题，不要编号。' },
      { role: 'user', content: `原标题：${originalTitle}\n\n生成5个优化版本：` }
    ],
    temperature: 1.0,
    max_tokens: 500,
  });

  const titles = completion.choices[0].message.content
    .split('\n')
    .filter(t => t.trim())
    .map(t => t.replace(/^\d+[\.\、\)]\s*/, '').trim());

  return titles;
}

export async function generateHashtags(topic, persona = null) {
  const client = getClient();
  const model = process.env.AI_MODEL || 'gpt-4o-mini';

  const completion = await client.chat.completions.create({
    model,
    messages: [
      { role: 'system', content: personaPrompt(persona) + '根据主题生成10个小红书热门话题标签，每个以#开头。直接返回标签，一行一个。' },
      { role: 'user', content: `主题：${topic}` }
    ],
    temperature: 0.7,
    max_tokens: 200,
  });

  return completion.choices[0].message.content
    .split('\n')
    .filter(t => t.trim().startsWith('#'));
}

export async function expandOutline(outline, persona = null) {
  const client = getClient();
  const model = process.env.AI_MODEL || 'gpt-4o-mini';

  const completion = await client.chat.completions.create({
    model,
    messages: [
      { role: 'system', content: personaPrompt(persona) + SYSTEM_PROMPT },
      { role: 'user', content: `请将以下大纲扩展为一篇完整的小红书笔记：\n\n${outline}` }
    ],
    temperature: 0.85,
    max_tokens: 1200,
  });

  return completion.choices[0].message.content;
}

export async function rewriteNote(originalText, style = '全新视角', persona = null) {
  const client = getClient();
  const model = process.env.AI_MODEL || 'gpt-4o-mini';

  const hint = REWRITE_STYLE_HINTS[style] || REWRITE_STYLE_HINTS['全新视角'];

  const completion = await client.chat.completions.create({
    model,
    messages: [
      { role: 'system', content: personaPrompt(persona) + SYSTEM_PROMPT },
      { role: 'user', content: `请${hint}，把以下内容改写为一篇新的小红书笔记：\n\n${originalText}` }
    ],
    temperature: 0.9,
    max_tokens: 1200,
  });

  return completion.choices[0].message.content;
}

export async function analysisReport(noteContent, persona = null) {
  const client = getClient();
  const model = process.env.AI_MODEL || 'gpt-4o-mini';

  const completion = await client.chat.completions.create({
    model,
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
【改进建议】3条具体优化建议`
      },
      { role: 'user', content: `请分析这篇笔记：\n\n${noteContent}` }
    ],
    temperature: 0.6,
    max_tokens: 800,
  });

  return completion.choices[0].message.content;
}

export async function generateCoverPrompt(noteContent, persona = null) {
  const client = getClient();
  const model = process.env.AI_MODEL || 'gpt-4o-mini';

  const completion = await client.chat.completions.create({
    model,
    messages: [
      {
        role: 'system',
        content: personaPrompt(persona) + `你是小红书封面图设计专家。根据笔记内容，生成3个适合做小红书封面图的AI绘图提示词（Prompt），用英文写，适合Midjourney/DALL-E使用。每个prompt要描述清楚画面构图、色彩、文字位置、风格。小红书封面风格通常是：明亮、高饱和度、吸引眼球、有文字区域留白。

输出格式：每行一个prompt，用 | 分隔编号和内容`
      },
      { role: 'user', content: `笔记内容：\n\n${noteContent}\n\n生成3个封面图prompt：` }
    ],
    temperature: 0.9,
    max_tokens: 600,
  });

  return completion.choices[0].message.content;
}

export async function checkSensitive(content, persona = null) {
  const client = getClient();
  const model = process.env.AI_MODEL || 'gpt-4o-mini';

  const completion = await client.chat.completions.create({
    model,
    messages: [
      {
        role: 'system',
        content: personaPrompt(persona) + `你是小红书内容审核专家。检查给定内容是否存在以下问题：
1. 医疗/药品违规宣传
2. 虚假夸大广告用语（最好、第一、绝对等极限词）
3. 金融理财诱导
4. 敏感政治话题
5. 色情低俗内容
6. 第三方平台导流（微信号、二维码等）

输出格式：
【是否违规】是/否
【风险等级】高/中/低/无
【问题详情】逐条列出具体问题（没有则写"无"）
【修改建议】如果有问题，给出具体修改建议`
      },
      { role: 'user', content: `请审核以下内容：\n\n${content}` }
    ],
    temperature: 0.3,
    max_tokens: 500,
  });

  return completion.choices[0].message.content;
}

export async function adaptMultiPlatform(content, persona = null) {
  const client = getClient();
  const model = process.env.AI_MODEL || 'gpt-4o-mini';

  const completion = await client.chat.completions.create({
    model,
    messages: [
      {
        role: 'system',
        content: personaPrompt(persona) + `你是多平台内容改编专家。根据用户提供的原文，生成适配以下5个平台的版本。每个平台的风格要求：

【抖音】口播/短视频文案风格，口语化、有钩子开头、节奏快、带emoji，100-200字
【公众号】深度长文风格，结构清晰、有观点、娓娓道来，300-500字
【知乎】知识分享风格，有理有据、问答感、专业但不枯燥，200-400字
【微博】短平快风格，精炼有力、话题感强、适合转发，100字左右
【朋友圈】熟人分享风格，轻松随意、生活化、像跟朋友聊天，100-200字

输出格式：
【抖音】xxx
【公众号】xxx
【知乎】xxx
【微博】xxx
【朋友圈】xxx`
      },
      { role: 'user', content: `请将以下内容改编为多平台版本：\n\n${content}` }
    ],
    temperature: 0.9,
    max_tokens: 2000,
  });

  const text = completion.choices[0].message.content;
  const platforms = {};
  const parts = text.split('【');
  for (const part of parts) {
    for (const key of ['抖音', '公众号', '知乎', '微博', '朋友圈']) {
      if (part.startsWith(`${key}】`)) {
        platforms[key] = part.replace(`${key}】`, '').trim();
      }
    }
  }
  return platforms;
}

export async function analyzeCompetitor(content, persona = null) {
  const client = getClient();
  const model = process.env.AI_MODEL || 'gpt-4o-mini';

  const completion = await client.chat.completions.create({
    model,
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
【可借鉴策略】3条具体可行的策略建议`
      },
      { role: 'user', content: `请分析这个竞品的内容：\n\n${content}` }
    ],
    temperature: 0.7,
    max_tokens: 2000,
  });

  return completion.choices[0].message.content;
}

export async function generateCoverImage(noteContent, persona = null) {
  const client = getClient();
  const model = process.env.AI_MODEL || 'gpt-4o-mini';

  const promptGen = await client.chat.completions.create({
    model,
    messages: [
      {
        role: 'system',
        content: personaPrompt(persona) + `你是小红书封面图设计师。根据笔记内容，用中文生成1个适合AI生图的小红书封面图描述。

小红书封面特征：
- 明亮柔和的自然光，高饱和度
- 俯拍/平铺构图
- 留出顶部1/3空白区域给文字标题
- 背景干净（大理石、白墙、木质桌面）
- 主体突出，前景清晰，浅景深
- 精致的ins风格，温暖色调
- 3:4竖版比例，适合手机屏幕

输出：直接返回中文画面描述，不要编号、不要前缀、不要引号。在描述末尾加上"竖版3:4构图"。`
      },
      { role: 'user', content: `笔记内容：\n\n${noteContent}\n\n生成封面图描述：` }
    ],
    temperature: 0.8,
    max_tokens: 300,
  });

  const imagePrompt = promptGen.choices[0].message.content.trim();

  const imgApiKey = process.env.IMAGE_API_KEY || process.env.AI_API_KEY;
  const imgBaseUrl = process.env.IMAGE_BASE_URL || 'https://api.siliconflow.cn/v1';
  const imgModel = process.env.IMAGE_MODEL || 'Kwai-Kolors/Kolors';

  const resp = await fetch(`${imgBaseUrl}/images/generations`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${imgApiKey}`,
    },
    body: JSON.stringify({
      model: imgModel,
      prompt: imagePrompt,
      n: 1,
      image_size: '768x1024',
    }),
  });

  const data = await resp.json();
  if (!resp.ok) {
    throw new Error(`Image generation failed: ${JSON.stringify(data)}`);
  }

  const imageUrl = data.data?.[0]?.url || data.images?.[0]?.url || '';
  return { imageUrl, prompt: imagePrompt };
}

export async function batchUnifyImages(images, style, persona = null) {
  const visionClient = getVisionClient();
  const visionModel = 'Qwen/Qwen3-VL-30B-A3B-Instruct';

  const stylePrompts = {
    'ins风': '明亮柔和自然光，白色大理石背景，干净简约构图，低饱和度，暖色调，精致的ins风格',
    '高级感': '暗调高级，深色背景，戏剧性侧光，金属质感，低饱和度，时尚杂志风格',
    '清新自然': '柔和的自然光，浅色木质背景，绿色植物点缀，清新通透，日系简约风格',
    '温暖治愈': '温暖暖黄光，毛绒质感，粉色/奶油色背景，柔焦效果，可爱温馨风格',
    '极简白': '纯白背景，极简构图，硬光，高对比度，干净利落，产品摄影风格',
  };

  const stylePrompt = stylePrompts[style] || stylePrompts['ins风'];

  // Step 1: Describe all images with vision model
  const descriptions = [];
  const imageContents = images.map(img => ({
    type: 'image_url',
    image_url: { url: `data:image/jpeg;base64,${img}` },
  }));

  const descCompletion = await visionClient.chat.completions.create({
    model: visionModel,
    messages: [
      {
        role: 'system',
        content: '你是产品摄影分析专家。为每张图用中文写一个简短的画面描述（20字以内），只描述主体内容和构图，不要主观评价。每行一个描述，格式"图N：xxx"。',
      },
      {
        role: 'user',
        content: [...imageContents, { type: 'text', text: '请按顺序描述每张图片的内容。' }],
      },
    ],
    max_tokens: 500,
  });

  const descText = descCompletion.choices[0].message.content;
  const descLines = descText.split('\n').filter(l => l.match(/图\d+/));
  for (const line of descLines) {
    const match = line.match(/图\d+[：:]\s*(.+)/);
    descriptions.push(match ? match[1].trim() : line.trim());
  }
  // Fill missing descriptions
  while (descriptions.length < images.length) descriptions.push('产品展示图');

  // Step 2: Generate images with unified style
  const imgApiKey = process.env.IMAGE_API_KEY || process.env.AI_API_KEY;
  const imgBaseUrl = process.env.IMAGE_BASE_URL || 'https://api.siliconflow.cn/v1';
  const imgModel = process.env.IMAGE_MODEL || 'Kwai-Kolors/Kolors';

  const results = [];
  for (let i = 0; i < images.length; i++) {
    const prompt = `${descriptions[i]}，${stylePrompt}，3:4竖版构图，小红书封面风格`;
    try {
      const resp = await fetch(`${imgBaseUrl}/images/generations`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${imgApiKey}`,
        },
        body: JSON.stringify({
          model: imgModel,
          prompt,
          n: 1,
          image_size: '768x1024',
        }),
      });
      const data = await resp.json();
      if (resp.ok) {
        results.push({
          index: i,
          imageUrl: data.data?.[0]?.url || data.images?.[0]?.url || '',
          prompt,
          description: descriptions[i],
        });
      } else {
        results.push({ index: i, error: data.message || '生成失败', description: descriptions[i] });
      }
    } catch (err) {
      results.push({ index: i, error: err.message, description: descriptions[i] });
    }
  }

  return { results, stylePrompt };
}

export async function learnStyle(samples, persona = null) {
  const client = getClient();
  const model = process.env.AI_MODEL || 'gpt-4o-mini';

  const completion = await client.chat.completions.create({
    model,
    messages: [
      {
        role: 'system',
        content: personaPrompt(persona) + `你是一位写作风格分析专家。用户会提供3-5篇自己写的作品，请分析并提取其个人写作风格。

输出格式：
【语气特征】用3-5个形容词描述整体语气（如：温暖治愈、犀利直率、幽默自嘲等）
【句式特点】分析常用句式结构（如：短句为主、喜欢用反问句、先抛结论再解释等）
【高频词汇】列出5-10个反复出现的特色词汇或短语
【开头模式】总结常用的开头方式（如：提问开头、故事引入、结论先行等）
【段落节奏】分析段落长度和节奏特征
【emoji习惯】如果使用emoji，描述使用频率和偏好
【标志性表达】提取2-3个有辨识度的个人化表达方式
【风格综述】用一段话总结这个作者的写作风格，供AI模仿使用`
      },
      { role: 'user', content: `以下是我的过往作品，请分析我的写作风格：\n\n${samples}` }
    ],
    temperature: 0.6,
    max_tokens: 1000,
  });

  return completion.choices[0].message.content;
}

function getVisionClient() {
  const apiKey = process.env.IMAGE_API_KEY || process.env.AI_API_KEY || '';
  const baseURL = process.env.IMAGE_BASE_URL || 'https://api.siliconflow.cn/v1';
  return new OpenAI({ apiKey, baseURL });
}

export async function imageToNote(imageBase64, style = '推荐', persona = null) {
  const client = getVisionClient();
  const model = 'Qwen/Qwen3-VL-30B-A3B-Instruct';

  const hint = STYLE_HINTS[style] || STYLE_HINTS['推荐'];

  const completion = await client.chat.completions.create({
    model,
    messages: [
      { role: 'system', content: personaPrompt(persona) + SYSTEM_PROMPT },
      {
        role: 'user',
        content: [
          {
            type: 'image_url',
            image_url: { url: `data:image/jpeg;base64,${imageBase64}` },
          },
          {
            type: 'text',
            text: `请分析这张图片的内容，${hint}\n\n要求：\n1. 识别图片中的主体（产品/场景/食物/穿搭等）\n2. 根据图片氛围生成一篇小红书笔记\n3. 标题要有吸引力\n4. 正文包含对图片内容的描述\n5. 不要编造没有的信息`,
          },
        ],
      },
    ],
    temperature: 0.9,
    max_tokens: 1000,
  });

  return completion.choices[0].message.content;
}

export async function cloneRewrite(originalContent, persona = null) {
  const client = getClient();
  const model = process.env.AI_MODEL || 'gpt-4o-mini';

  const completion = await client.chat.completions.create({
    model,
    messages: [
      {
        role: 'system',
        content: personaPrompt(persona) + `你是小红书爆款克隆改写专家。根据用户提供的爆款笔记，做"结构复用+内容重写"，生成一篇全新笔记。

规则：
1. 保留原文的爆款框架（钩子类型、内容节奏、互动方式）
2. 内容100%重写，不能照搬原句
3. 换成全新的例子、场景、产品（如果原文推荐A产品，你推荐同类但不同的B产品）
4. 保持同样的情绪节奏和感染力
5. 降重率需达到70%以上
6. 输出为完整的小红书笔记格式

输出格式：
【原标题结构】一句话总结原文的钩子和标题套路
【新标题】xxx
【新正文】xxx
【新标签】#xxx #xxx`,
      },
      {
        role: 'user',
        content: `请克隆改写以下爆款笔记，保留爆款结构，内容全部重写：\n\n${originalContent}`,
      },
    ],
    temperature: 0.9,
    max_tokens: 1500,
  });

  return completion.choices[0].message.content;
}

export async function generatePackage({ topic, style, imageBase64, reference }, persona = null) {
  const client = getClient();
  const model = process.env.AI_MODEL || 'gpt-4o-mini';
  const imgApiKey = process.env.IMAGE_API_KEY || process.env.AI_API_KEY;
  const imgBaseUrl = process.env.IMAGE_BASE_URL || 'https://api.siliconflow.cn/v1';
  const imgModel = process.env.IMAGE_MODEL || 'Kwai-Kolors/Kolors';

  const styleHints = {
    '推荐': '好物推荐/种草安利，兴奋真诚',
    '教程': '干货教程/步骤攻略，清晰专业',
    '测评': '真实测评/优缺点分析，客观可信',
    'vlog': '生活分享/vlog记录，温暖随意',
    '探店': '探店打卡/地点攻略，画面感强',
  };
  const styleHint = styleHints[style] || styleHints['推荐'];

  let imageDesc = '';
  if (imageBase64) {
    const visionClient = getVisionClient();
    try {
      const descRes = await visionClient.chat.completions.create({
        model: 'Qwen/Qwen3-VL-30B-A3B-Instruct',
        messages: [
          { role: 'system', content: '用一句话中文描述图片主体内容，20字以内。' },
          { role: 'user', content: [{ type: 'image_url', image_url: { url: `data:image/jpeg;base64,${imageBase64}` } }, { type: 'text', text: '描述这张图' }] },
        ],
        max_tokens: 100,
      });
      imageDesc = descRes.choices[0].message.content.trim();
    } catch (e) { console.error('Optional AI call failed:', e.message); }
  }

  let userPrompt = `请为以下主题生成一套完整的小红书笔记：\n\n主题：${topic}\n风格：${styleHint}`;
  if (imageDesc) userPrompt += `\n配图内容：${imageDesc}`;
  if (reference) userPrompt += `\n\n参考以下爆款的风格和结构：\n${reference}`;
  userPrompt += '\n\n输出完整笔记包：';

  const completion = await client.chat.completions.create({
    model,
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
  });

  const text = completion.choices[0].message.content || '';
  const titleMatch = text.match(/【标题】\s*([\s\S]*?)(?=【正文】|$)/);
  const bodyMatch = text.match(/【正文】\s*([\s\S]*?)(?=【标签】|$)/);
  const tagsMatch = text.match(/【标签】\s*([\s\S]*?)$/);

  const result = {
    title: titleMatch ? titleMatch[1].trim() : '',
    body: bodyMatch ? bodyMatch[1].trim() : '',
    hashtags: tagsMatch ? tagsMatch[1].trim() : '',
  };

  let coverImage = null;
  if (imgApiKey) {
    try {
      const coverPrompt = `小红书封面图，${topic}，明亮自然光，高饱和度，3:4竖版，ins风格，上部留白给文字`;
      const coverResp = await fetch(`${imgBaseUrl}/images/generations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${imgApiKey}` },
        body: JSON.stringify({ model: imgModel, prompt: coverPrompt, n: 1, image_size: '768x1024' }),
      });
      const coverData = await coverResp.json();
      if (coverResp.ok) {
        coverImage = coverData.data?.[0]?.url || coverData.images?.[0]?.url || null;
      }
    } catch (e) { console.error('Optional AI call failed:', e.message); }
  }

  return { title: result.title, body: result.body, hashtags: result.hashtags, coverImage };
}

export async function deconstructContent(content, persona = null) {
  const client = getClient();
  const model = process.env.AI_MODEL || 'gpt-4o-mini';

  const completion = await client.chat.completions.create({
    model,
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

【适配建议】如果要用这种风格在{persona ? persona.name || '你' : '你'}的账号上发，怎么调整更好`,
      },
      { role: 'user', content },
    ],
    temperature: 0.7,
    max_tokens: 2000,
  });

  return completion.choices[0].message.content;
}

export async function generateVideoScript({ topic, style = '好物推荐', duration = '60秒' }, persona = null) {
  const client = getClient();
  const model = process.env.AI_MODEL || 'gpt-4o-mini';

  const completion = await client.chat.completions.create({
    model,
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
| 8-15s | xxx | xxx | xxx |
...（按时间分段，覆盖全部时长）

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
  });

  return completion.choices[0].message.content;
}

export async function humanize(text) {
  const client = getClient();
  const model = process.env.AI_MODEL || 'gpt-4o-mini';

  const completion = await client.chat.completions.create({
    model,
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

重要：不要改变原文的主题、观点和信息量。只做"语气翻译"：从AI书面语 → 真人聊天语。`,
      },
      { role: 'user', content: text },
    ],
    temperature: 0.8,
    max_tokens: 3000,
  });

  return completion.choices[0].message.content;
}
