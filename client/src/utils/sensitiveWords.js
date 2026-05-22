const CATEGORIES = {
  absolute: { label: '极限用语', severity: 'high', desc: '违反广告法，禁止使用绝对化表述' },
  medical: { label: '医疗宣称', severity: 'high', desc: '非医疗资质禁止宣称治疗功效' },
  efficacy: { label: '功效承诺', severity: 'high', desc: '化妆品/食品禁止承诺功效' },
  falseAd: { label: '虚假夸大', severity: 'high', desc: '虚假或无法验证的夸大宣传' },
  finance: { label: '金融诱导', severity: 'high', desc: '禁止收益承诺和投资诱导' },
  diversion: { label: '导流违规', severity: 'medium', desc: '禁止引导到站外平台' },
  competitor: { label: '竞品平台', severity: 'medium', desc: '提及竞品平台可能被限流' },
  prohibited: { label: '平台禁售/禁推', severity: 'high', desc: '小红书禁售禁推品类' },
};

const WORDS = [
  // ===== 极限用语 =====
  { word: '最好', category: 'absolute', reason: '极限词，建议改为"很不错"' },
  { word: '第一', category: 'absolute', reason: '极限词，需有权威数据支撑' },
  { word: '唯一', category: 'absolute', reason: '极限词，广告法禁止' },
  { word: '顶级', category: 'absolute', reason: '极限词，建议改为"高端"' },
  { word: '绝对', category: 'absolute', reason: '极限词，广告法禁止' },
  { word: '最', category: 'absolute', reason: '极限词（作为前缀时），建议去掉或用"很"' },
  { word: '极佳', category: 'absolute', reason: '极限词' },
  { word: '极致', category: 'absolute', reason: '极限词，建议改为"非常"' },
  { word: '完美', category: 'absolute', reason: '极限词，建议改为"很不错"' },
  { word: '全网第一', category: 'absolute', reason: '极限词' },
  { word: '全网最低', category: 'absolute', reason: '极限词' },
  { word: '销量第一', category: 'absolute', reason: '极限词，需有数据证明' },
  { word: '首选', category: 'absolute', reason: '极限词，建议改为"推荐"' },
  { word: '王牌', category: 'absolute', reason: '极限词' },
  { word: '冠军', category: 'absolute', reason: '极限词' },
  { word: '无敌', category: 'absolute', reason: '极限词' },
  { word: '绝了', category: 'absolute', reason: '可作为口语保留，但注意上下文' },
  { word: '天花板', category: 'absolute', reason: '极限比喻，平台可能判定违规' },
  { word: '最佳', category: 'absolute', reason: '极限词，建议改为"很适合"' },
  { word: '最优', category: 'absolute', reason: '极限词' },
  { word: '最强', category: 'absolute', reason: '极限词，建议改为"很强"' },
  { word: '最高级', category: 'absolute', reason: '极限词' },
  { word: '无人能敌', category: 'absolute', reason: '极限词' },
  { word: '史无前例', category: 'absolute', reason: '极限词' },
  { word: '绝无仅有', category: 'absolute', reason: '极限词' },
  { word: '独一无二', category: 'absolute', reason: '极限词，建议改为"很有特色"' },
  { word: '无与伦比', category: 'absolute', reason: '极限词' },
  { word: '全球首发', category: 'absolute', reason: '极限词' },
  { word: '全行业第一', category: 'absolute', reason: '极限词' },
  { word: '100分', category: 'absolute', reason: '极限评分，建议改为具体描述' },
  { word: '0缺点', category: 'absolute', reason: '极限词' },
  { word: '无可挑剔', category: 'absolute', reason: '极限词' },

  // ===== 医疗宣称 =====
  { word: '治疗', category: 'medical', reason: '医疗用语，非药品禁止使用' },
  { word: '治愈', category: 'medical', reason: '医疗用语' },
  { word: '消炎', category: 'medical', reason: '医疗用语' },
  { word: '杀菌', category: 'medical', reason: '医疗用语' },
  { word: '抑菌', category: 'medical', reason: '医疗用语，化妆品不可宣称' },
  { word: '抗菌', category: 'medical', reason: '医疗用语' },
  { word: '抗病毒', category: 'medical', reason: '医疗用语' },
  { word: '药妆', category: 'medical', reason: '中国禁止宣称药妆概念' },
  { word: '药妆品', category: 'medical', reason: '中国禁止宣称药妆概念' },
  { word: '医学护肤', category: 'medical', reason: '非械字号产品禁止使用' },
  { word: '医学级', category: 'medical', reason: '非械字号产品禁止使用' },
  { word: '医美级', category: 'medical', reason: '化妆品不可宣称医美级' },
  { word: '处方', category: 'medical', reason: '医疗用语，非药品禁用' },
  { word: '中药', category: 'medical', reason: '非药品禁止宣称含中药成分功效' },
  { word: '治愈率', category: 'medical', reason: '医疗用语' },
  { word: '祛痘', category: 'medical', reason: '医疗用语，化妆品不可宣称' },
  { word: '脱敏', category: 'medical', reason: '医疗用语' },
  { word: '止痒', category: 'medical', reason: '医疗用语，化妆品不可宣称' },
  { word: '抗敏', category: 'medical', reason: '医疗用语' },
  { word: '疤痕修复', category: 'medical', reason: '医疗用语' },
  { word: '活血', category: 'medical', reason: '医疗用语' },
  { word: '化瘀', category: 'medical', reason: '医疗用语' },
  { word: '增强免疫', category: 'medical', reason: '医疗用语，食品不可宣称' },
  { word: '提高免疫力', category: 'medical', reason: '医疗用语，食品不可宣称' },
  { word: '械字号', category: 'medical', reason: '非械字号产品不可暗示医疗器械属性' },
  { word: '医用级别', category: 'medical', reason: '医疗用语' },
  { word: '皮肤科推荐', category: 'medical', reason: '医疗背书暗示' },
  { word: '医生推荐', category: 'medical', reason: '医疗背书暗示，需权威证明' },

  // ===== 功效承诺（化妆品/食品） =====
  { word: '祛斑', category: 'efficacy', reason: '属特殊化妆品功效，需特证' },
  { word: '美白', category: 'efficacy', reason: '属特殊化妆品功效，需特证' },
  { word: '防晒', category: 'efficacy', reason: '属特殊化妆品功效，需特证' },
  { word: '抗衰老', category: 'efficacy', reason: '功效承诺，建议改为"抗初老"' },
  { word: '抗皱', category: 'efficacy', reason: '功效承诺，需有检测报告' },
  { word: '紧致', category: 'efficacy', reason: '功效承诺，建议加"感觉"' },
  { word: '瘦脸', category: 'efficacy', reason: '功效承诺，化妆品不可宣称' },
  { word: '减肥', category: 'efficacy', reason: '食品不可宣称减肥功效' },
  { word: '瘦身', category: 'efficacy', reason: '功效承诺' },
  { word: '纤体', category: 'efficacy', reason: '功效承诺' },
  { word: '排毒', category: 'efficacy', reason: '功效承诺，医学概念不可用于化妆品' },
  { word: '增高', category: 'efficacy', reason: '功效承诺' },
  { word: '长高', category: 'efficacy', reason: '功效承诺' },
  { word: '再生', category: 'efficacy', reason: '功效承诺，化妆品不可宣称' },
  { word: '修复', category: 'efficacy', reason: '功效承诺，需谨慎使用' },
  { word: '根治', category: 'efficacy', reason: '功效承诺，禁止使用' },
  { word: '淡斑', category: 'efficacy', reason: '属特殊化妆品功效，需特证' },
  { word: '祛黄', category: 'efficacy', reason: '功效承诺' },
  { word: '去皱', category: 'efficacy', reason: '功效承诺，需检测报告' },
  { word: '提拉', category: 'efficacy', reason: '功效承诺，建议改为"感觉有提拉效果"' },
  { word: '填充', category: 'efficacy', reason: '医疗美容用语，化妆品禁用' },
  { word: '减脂', category: 'efficacy', reason: '功效承诺' },
  { word: '燃脂', category: 'efficacy', reason: '功效承诺' },
  { word: '溶脂', category: 'efficacy', reason: '医疗美容用语' },
  { word: '丰胸', category: 'efficacy', reason: '功效承诺，化妆品不可宣称' },
  { word: '丰乳', category: 'efficacy', reason: '功效承诺' },
  { word: '生发', category: 'efficacy', reason: '属特殊化妆品功效，需特证' },
  { word: '防脱', category: 'efficacy', reason: '属特殊化妆品功效，需特证' },
  { word: '育发', category: 'efficacy', reason: '属特殊化妆品功效，需特证' },
  { word: '七天白', category: 'efficacy', reason: '功效承诺，夸大宣传' },
  { word: '三天淡斑', category: 'efficacy', reason: '功效承诺，夸大宣传' },
  { word: '一抹即白', category: 'efficacy', reason: '功效承诺，夸大宣传' },

  // ===== 虚假夸大 =====
  { word: '永久', category: 'falseAd', reason: '虚假夸大，禁止使用' },
  { word: '万能', category: 'falseAd', reason: '虚假夸大' },
  { word: '100%', category: 'falseAd', reason: '绝对化承诺，建议改为具体数据' },
  { word: '百分之百', category: 'falseAd', reason: '绝对化承诺' },
  { word: '立竿见影', category: 'falseAd', reason: '夸大功效' },
  { word: '立刻见效', category: 'falseAd', reason: '夸大功效' },
  { word: '秒变', category: 'falseAd', reason: '夸大宣传' },
  { word: '瞬间', category: 'falseAd', reason: '夸大宣传' },
  { word: '神器', category: 'falseAd', reason: '夸大宣传，平台可能判定为标题党' },
  { word: '神物', category: 'falseAd', reason: '夸大宣传' },
  { word: '必买', category: 'falseAd', reason: '诱导性夸大' },
  { word: '不买后悔', category: 'falseAd', reason: '诱导性夸大' },
  { word: '零差评', category: 'falseAd', reason: '绝对化承诺' },
  { word: '0差评', category: 'falseAd', reason: '绝对化承诺' },
  { word: '人人适用', category: 'falseAd', reason: '绝对化承诺' },
  { word: '永不', category: 'falseAd', reason: '绝对化承诺' },
  { word: '史上最', category: 'falseAd', reason: '极限夸大' },
  { word: '全球首款', category: 'falseAd', reason: '需权威证明' },
  { word: '革命性', category: 'falseAd', reason: '夸大宣传' },
  { word: '颠覆性', category: 'falseAd', reason: '夸大宣传' },
  { word: '一瓶搞定', category: 'falseAd', reason: '夸大功效' },
  { word: '一抹就', category: 'falseAd', reason: '夸大功效' },
  { word: '三天见效', category: 'falseAd', reason: '夸大速度' },
  { word: '七天换肤', category: 'falseAd', reason: '夸大功效，化妆品不可宣称' },
  { word: '懒人必备', category: 'falseAd', reason: '诱导性夸大' },
  { word: '闭眼入', category: 'falseAd', reason: '诱导性夸大，平台可能判定违规' },
  { word: '无脑入', category: 'falseAd', reason: '诱导性夸大' },
  { word: '亲测有效', category: 'falseAd', reason: '主观体验表述，注意避免暗示功效' },
  { word: '谁用谁知道', category: 'falseAd', reason: '暗示性夸大' },
  { word: '效果惊人', category: 'falseAd', reason: '夸大宣传' },
  { word: '逆天', category: 'falseAd', reason: '夸大宣传' },
  { word: 'NB', category: 'falseAd', reason: '口语夸大，建议改具体描述' },

  // ===== 金融诱导 =====
  { word: '稳赚', category: 'finance', reason: '收益承诺，禁止使用' },
  { word: '保本', category: 'finance', reason: '收益承诺' },
  { word: '保底', category: 'finance', reason: '收益承诺' },
  { word: '收益', category: 'finance', reason: '投资相关，需持牌' },
  { word: '回报率', category: 'finance', reason: '投资诱导' },
  { word: '年化', category: 'finance', reason: '投资相关，非持牌禁止' },
  { word: '理财', category: 'finance', reason: '金融产品，需持牌' },
  { word: '高收益', category: 'finance', reason: '投资诱导' },
  { word: '躺赚', category: 'finance', reason: '收益承诺' },
  { word: '副业赚钱', category: 'finance', reason: '可能触发理财诱导审核' },
  { word: '日入', category: 'finance', reason: '收益承诺' },
  { word: '月入过万', category: 'finance', reason: '收益承诺' },
  { word: '零风险', category: 'finance', reason: '投资诱导' },
  { word: '无风险', category: 'finance', reason: '收益承诺' },
  { word: '只涨不跌', category: 'finance', reason: '收益承诺' },
  { word: '快速回本', category: 'finance', reason: '投资诱导' },
  { word: '被动收入', category: 'finance', reason: '投资诱导' },
  { word: '睡后收入', category: 'finance', reason: '投资诱导' },
  { word: '薅羊毛', category: 'finance', reason: '可能触发营销审核' },
  { word: '白嫖', category: 'finance', reason: '表述不当' },
  { word: '荐股', category: 'finance', reason: '非法金融活动' },
  { word: '炒股', category: 'finance', reason: '投资相关，需持牌' },
  { word: '数字资产', category: 'finance', reason: '投资相关' },
  { word: '比特币', category: 'finance', reason: '虚拟货币，平台禁止' },
  { word: '虚拟货币', category: 'finance', reason: '平台禁止' },

  // ===== 导流违规 =====
  { word: '加微信', category: 'diversion', reason: '导流违规，小红书禁止引导站外' },
  { word: '加V', category: 'diversion', reason: '导流暗示' },
  { word: '扫码', category: 'diversion', reason: '导流违规' },
  { word: '加我', category: 'diversion', reason: '导流暗示' },
  { word: '私聊', category: 'diversion', reason: '导流暗示' },
  { word: '私信我', category: 'diversion', reason: '可正常使用，但频繁引导可能被判定营销' },
  { word: '点击链接', category: 'diversion', reason: '导流违规' },
  { word: '复制链接', category: 'diversion', reason: '导流违规' },
  { word: '淘宝搜', category: 'diversion', reason: '引导到电商平台' },
  { word: '拼多多', category: 'diversion', reason: '竞品电商' },
  { word: '抖音搜', category: 'diversion', reason: '导流到竞品平台' },
  { word: '私信领取', category: 'diversion', reason: '导流暗示' },
  { word: '关注领取', category: 'diversion', reason: '导流暗示' },
  { word: '扣1', category: 'diversion', reason: '导流暗示' },
  { word: '主页有', category: 'diversion', reason: '导流暗示' },
  { word: '看主页', category: 'diversion', reason: '导流暗示' },
  { word: '戳链接', category: 'diversion', reason: '导流违规' },
  { word: '进群', category: 'diversion', reason: '导流到站外社群' },
  { word: '加群', category: 'diversion', reason: '导流到站外社群' },
  { word: '添加好友', category: 'diversion', reason: '导流违规' },
  { word: '联系方式', category: 'diversion', reason: '导流违规' },
  { word: '微信号', category: 'diversion', reason: '导流违规，小红书禁止暴露站外联系方式' },

  // ===== 竞品平台名称 =====
  { word: '抖音', category: 'competitor', reason: '提及竞品平台可能被限流' },
  { word: '快手', category: 'competitor', reason: '提及竞品平台' },
  { word: 'B站', category: 'competitor', reason: '提及竞品平台' },
  { word: 'bilibili', category: 'competitor', reason: '提及竞品平台' },
  { word: '视频号', category: 'competitor', reason: '提及竞品平台' },
  { word: '公众号', category: 'competitor', reason: '提及竞品平台' },
  { word: '知乎', category: 'competitor', reason: '提及竞品平台' },
  { word: '豆瓣', category: 'competitor', reason: '提及竞品平台' },

  // ===== 平台禁售/禁推 =====
  { word: '口罩', category: 'prohibited', reason: '特殊时期可能禁推' },
  { word: '烟草', category: 'prohibited', reason: '禁推品类' },
  { word: '电子烟', category: 'prohibited', reason: '禁推品类' },
  { word: '彩票', category: 'prohibited', reason: '禁推品类' },
  { word: '赌博', category: 'prohibited', reason: '违法内容' },
  { word: '高仿', category: 'prohibited', reason: '侵权商品' },
  { word: 'A货', category: 'prohibited', reason: '侵权商品' },
  { word: '原单', category: 'prohibited', reason: '侵权商品' },
  { word: '复刻', category: 'prohibited', reason: '侵权风险' },
  { word: '隐形眼镜', category: 'prohibited', reason: '医疗器械，需资质' },
  { word: '美瞳', category: 'prohibited', reason: '医疗器械，需资质' },
  { word: '代购', category: 'prohibited', reason: '平台限制代购内容' },
  { word: '海外代购', category: 'prohibited', reason: '平台限制代购内容' },
  { word: '药品', category: 'prohibited', reason: '禁止推广药品' },
  { word: '处方药', category: 'prohibited', reason: '禁止推广' },
  { word: '保健品', category: 'prohibited', reason: '需广告审查' },
  { word: '干细胞', category: 'prohibited', reason: '禁止推广' },
  { word: '玻尿酸注射', category: 'prohibited', reason: '医疗美容，需资质' },
  { word: '肉毒素', category: 'prohibited', reason: '医疗美容，禁止推广' },
  { word: '水光针', category: 'prohibited', reason: '医疗美容，需资质' },
  { word: '童颜针', category: 'prohibited', reason: '医疗美容，禁止推广' },
  { word: '手术', category: 'prohibited', reason: '医疗手术，禁止推广' },
  { word: '整形', category: 'prohibited', reason: '医疗美容，易违规' },
  { word: '整容', category: 'prohibited', reason: '医疗美容，易违规' },
  { word: '微整', category: 'prohibited', reason: '医疗美容，易违规' },
  { word: '假发', category: 'prohibited', reason: '平台限制品类' },

  // ===== 教育培训（新增） =====
  { word: '包过', category: 'falseAd', reason: '教育培训承诺，禁止使用' },
  { word: '保过', category: 'falseAd', reason: '教育培训承诺' },
  { word: '包录取', category: 'falseAd', reason: '教育培训承诺' },
  { word: '真题', category: 'prohibited', reason: '教育培训，可能侵权违规' },
  { word: '考前答案', category: 'prohibited', reason: '违规内容' },
  { word: '代考', category: 'prohibited', reason: '违法内容' },
  { word: '代写', category: 'prohibited', reason: '违规内容' },
  { word: '枪手', category: 'prohibited', reason: '违规内容' },

  // ===== 母婴育儿（新增） =====
  { word: '奶粉推荐', category: 'efficacy', reason: '母婴食品，需注意广告法' },
  { word: '替代母乳', category: 'prohibited', reason: '婴幼儿配方食品广告限制' },
  { word: '接近母乳', category: 'prohibited', reason: '婴幼儿配方食品广告限制' },
  { word: '促进大脑发育', category: 'efficacy', reason: '婴幼儿食品不可宣称' },
  { word: '提高智力', category: 'efficacy', reason: '婴幼儿食品不可宣称' },
  { word: 'DHA增强', category: 'efficacy', reason: '功效暗示，需谨慎' },
];

// Build optimized lookup structures
const wordMap = new Map();
const wordList = []; // sorted by length descending for longest-match-first
for (const item of WORDS) {
  wordMap.set(item.word, item);
  wordList.push(item.word);
}
wordList.sort((a, b) => b.length - a.length);

/**
 * Scan text and return all matches with positions and category info.
 * Uses longest-match-first to avoid partial overlaps.
 */
export function scanSensitive(text) {
  if (!text) return [];
  const matches = [];
  const seen = new Set();
  for (const word of wordList) {
    if (seen.has(word)) continue;
    let idx = 0;
    while ((idx = text.indexOf(word, idx)) !== -1) {
      const info = wordMap.get(word);
      matches.push({
        word,
        category: info.category,
        severity: info.severity || CATEGORIES[info.category]?.severity,
        reason: info.reason,
        position: idx,
        length: word.length,
        categoryLabel: CATEGORIES[info.category]?.label,
      });
      idx += word.length;
    }
    seen.add(word);
  }
  matches.sort((a, b) => a.position - b.position);
  return matches;
}

/**
 * Get summary stats for a scan result.
 */
export function getScanSummary(matches) {
  const byCategory = {};
  const bySeverity = { high: 0, medium: 0, low: 0 };
  for (const m of matches) {
    byCategory[m.category] = (byCategory[m.category] || 0) + 1;
    bySeverity[m.severity] = (bySeverity[m.severity] || 0) + 1;
  }
  return {
    total: matches.length,
    byCategory,
    bySeverity,
    highCount: bySeverity.high || 0,
    mediumCount: bySeverity.medium || 0,
    isSafe: matches.length === 0,
    isRisky: (bySeverity.high || 0) > 0,
  };
}

export { CATEGORIES, WORDS };
export default { scanSensitive, getScanSummary, CATEGORIES, WORDS };
