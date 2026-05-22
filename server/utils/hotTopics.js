import { v4 as uuid } from 'uuid';
import OpenAI from 'openai';

const QIANFAN_API = 'https://qianfan.baidubce.com/api/v1/trending/list';
const QIANFAN_KEY = process.env.BAIDU_QIANFAN_API_KEY || '';

// Curated fallback topics when all else fails
const FALLBACK_TOPICS = [
  { keyword: 'ColorWalk色彩漫步穿搭', source: '小红书趋势', heat: 9800 },
  { keyword: '五一出行小众目的地', source: '小红书趋势', heat: 9500 },
  { keyword: '出片友好旅行攻略', source: '小红书趋势', heat: 9200 },
  { keyword: '春夏防晒霜推荐', source: '小红书热榜', heat: 8900 },
  { keyword: '微喇裤显瘦穿搭', source: '小红书热榜', heat: 8600 },
  { keyword: '空气感叠穿公式', source: '小红书趋势', heat: 8400 },
  { keyword: '原生骨相美学妆容', source: '小红书热榜', heat: 8200 },
  { keyword: '618必买清单攻略', source: '小红书热榜', heat: 8000 },
  { keyword: '美甲款式2026新款', source: '小红书热榜', heat: 7800 },
  { keyword: '化妆教程新手入门', source: '小红书热榜', heat: 7600 },
  { keyword: 'Offduty去班味穿搭', source: '小红书趋势', heat: 7400 },
  { keyword: '慢人友好旅行体验', source: '小红书趋势', heat: 7200 },
  { keyword: '运动日常化Sportique', source: '小红书趋势', heat: 7000 },
  { keyword: '适我化家居改造', source: '小红书趋势', heat: 6800 },
  { keyword: '软软fit松弛感职场穿搭', source: '小红书趋势', heat: 6600 },
  { keyword: '角落微丰容小空间改造', source: '小红书热榜', heat: 6400 },
  { keyword: 'Staycation城市度假风', source: '小红书趋势', heat: 6200 },
  { keyword: '吃货友好城市探店', source: '小红书热榜', heat: 6000 },
  { keyword: '云上舞白奶油风家居', source: '小红书趋势', heat: 5800 },
  { keyword: '手搓颜料转场视频教程', source: '小红书热榜', heat: 5600 },
];

function getAIClient() {
  const apiKey = process.env.AI_API_KEY || '';
  const baseURL = process.env.AI_BASE_URL || 'https://api.openai.com/v1';
  if (!apiKey) return null;
  return new OpenAI({ apiKey, baseURL });
}

async function fetchFromQianfan() {
  if (!QIANFAN_KEY) return null;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3000);

    const resp = await fetch(`${QIANFAN_API}?type=14`, {
      headers: {
        'Authorization': `Bearer ${QIANFAN_KEY}`,
        'Content-Type': 'application/json',
        'X-Appbuilder-Request-Id': uuid(),
      },
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);

    const json = await resp.json();
    if (json.code !== 0 || !json.data?.length) throw new Error(json.msg || 'Empty data');

    const topics = json.data.map(item => ({
      keyword: item.title || item.keyword || '',
      source: '小红书实时热榜',
      heat: parseInt(item.hot, 10) || (item.heat || 1000),
    }));

    console.log(`Fetched ${topics.length} XHS hot topics from 千帆 API`);
    return { topics, source: 'qianfan' };
  } catch (err) {
    console.log('千帆 API failed:', err.message);
    return null;
  }
}

async function fetchFromAI() {
  const client = getAIClient();
  if (!client) return null;

  const model = process.env.AI_MODEL || 'deepseek-chat';
  const today = new Date().toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' });

  try {
    const completion = await client.chat.completions.create({
      model,
      temperature: 0.9,
      max_tokens: 500,
      messages: [
        {
          role: 'system',
          content: `你是小红书热榜数据分析师。根据当前日期"${today}"，列出小红书平台当前最热门的20个话题/关键词。
要求：
1. 话题要反映近期真实的社会热点、季节性话题、流行趋势
2. 涵盖美妆、穿搭、美食、旅行、家居、生活方式等常见类目
3. 每个话题简短精炼（5-15字）
4. 标注来源是"小红书热榜"还是"小红书趋势"
5. 给出合理的热度值（5000-10000之间，最热的接近10000）
输出JSON数组，格式：[{"keyword":"话题名","source":"小红书热榜","heat":9500},...]
只输出JSON，不要其他文字。`,
        },
      ],
    });

    const text = completion.choices[0]?.message?.content || '';
    const jsonMatch = text.match(/\[[\s\S]*\]/);
    if (!jsonMatch) throw new Error('No JSON in response');

    const topics = JSON.parse(jsonMatch[0]);
    if (!Array.isArray(topics) || topics.length === 0) throw new Error('Invalid topics');

    console.log(`Generated ${topics.length} XHS hot topics via AI`);
    return { topics, source: 'ai' };
  } catch (err) {
    console.log('AI hot topics failed:', err.message);
    return null;
  }
}

export async function fetchHotTopics() {
  // 1. Try 千帆 AppBuilder real API first
  const qianfanResult = await fetchFromQianfan();
  if (qianfanResult) return qianfanResult;

  // 2. Try AI-generated topics
  const aiResult = await fetchFromAI();
  if (aiResult) return aiResult;

  // 3. Fallback to curated
  console.log('Using curated fallback topics');
  return { topics: FALLBACK_TOPICS, source: 'curated' };
}

export { FALLBACK_TOPICS };
