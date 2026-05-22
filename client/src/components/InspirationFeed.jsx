import React, { useState, useEffect } from 'react';
import { api } from '../api';

const CURATED_TITLES = [
  { text: '家人们谁懂啊！这个XX真的绝绝子', style: '推荐' },
  { text: '学生党必入！平价XX推荐，亲测好用不踩雷', style: '推荐' },
  { text: '打工人自救指南｜5个提升效率的小工具', style: '教程' },
  { text: '30岁后才知道的护肤真相，后悔没早知道', style: '教程' },
  { text: 'XX vs XX 真实对比测评，结果出乎意料', style: '测评' },
  { text: '用了3个月才敢说真话，XX到底值不值得买', style: '测评' },
  { text: '周末独居vlog｜一个人也要好好生活呀', style: 'vlog' },
  { text: '藏在老小区的宝藏店铺，本地人才知道', style: '探店' },
];

export default function InspirationFeed({ onSelect, compact }) {
  const [hotTopics, setHotTopics] = useState([]);
  const [hotSource, setHotSource] = useState('curated');
  const [loading, setLoading] = useState(false);
  const [expanded, setExpanded] = useState(!compact);

  useEffect(() => {
    setLoading(true);
    api.getHotTopics()
      .then(d => { setHotTopics(d.topics || []); setHotSource(d.source || 'curated'); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (compact && !expanded) {
    return (
      <button onClick={() => setExpanded(true)}
        className="text-xs text-amber-500 hover:text-amber-600 font-medium whitespace-nowrap flex items-center gap-1">
        💡 灵感
      </button>
    );
  }

  return (
    <div className="card space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-sm">💡 创意灵感</h3>
        {compact && (
          <button onClick={() => setExpanded(false)} className="text-xs text-gray-400 hover:text-gray-600">收起</button>
        )}
      </div>

      {/* Curated viral title templates */}
      <div>
        <p className="text-xs text-gray-400 mb-2">🔥 爆款标题模板</p>
        <div className="flex flex-wrap gap-1.5">
          {CURATED_TITLES.map((item, i) => (
            <button key={i} onClick={() => onSelect && onSelect(item.text, item.style)}
              className="text-xs bg-gray-50 hover:bg-amber-50 hover:text-amber-700 border border-gray-100 hover:border-amber-200 rounded-lg px-2.5 py-1.5 text-gray-600 transition-all text-left max-w-full"
              title="点击使用此模板">
              {item.text}
            </button>
          ))}
        </div>
      </div>

      {/* Hot topics from API */}
      <div>
        <p className="text-xs text-gray-400 mb-2">{hotSource === 'qianfan' ? '📈 实时热榜' : '📈 精选话题'}</p>
        {loading ? (
          <div className="flex gap-2 flex-wrap">
            {Array.from({ length: 6 }).map((_, i) => (
              <span key={i} className="bg-gray-100 animate-pulse rounded-full h-7 w-20" />
            ))}
          </div>
        ) : hotTopics.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {hotTopics.slice(0, 15).map((topic, i) => (
              <button key={topic.id || i} onClick={() => onSelect && onSelect(topic.keyword, '推荐')}
                className="text-xs bg-red-50 hover:bg-red-100 text-red-600 hover:text-red-700 border border-red-100 rounded-full px-2.5 py-1 transition-all whitespace-nowrap"
                title={`热度: ${topic.heat || '--'}`}>
                {topic.keyword}
              </button>
            ))}
          </div>
        ) : (
          <p className="text-xs text-gray-400 py-4 text-center">暂无热榜数据</p>
        )}
      </div>
    </div>
  );
}
