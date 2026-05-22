import React, { useState, useMemo } from 'react';
import { api } from '../../api';
import { useToast } from '../Toast';
import { exportMarkdown } from '../../utils/export';
import { scanSensitive, getScanSummary, CATEGORIES } from '../../utils/sensitiveWords';

export function SensitiveCheck({ text }) {
  const [show, setShow] = useState(false);
  const result = useMemo(() => {
    const matches = scanSensitive(text);
    return { matches, summary: getScanSummary(matches) };
  }, [text]);

  if (!text || result.summary.isSafe) return null;

  const { summary, matches } = result;
  const categoryKeys = Object.keys(summary.byCategory);

  return (
    <div className="mt-3 pt-3 border-t border-gray-100 dark:border-gray-700">
      <div className="flex items-center gap-2 mb-2">
        <button onClick={() => setShow(!show)}
          className={`text-xs font-medium flex items-center gap-1 ${summary.isRisky ? 'text-red-500 hover:text-red-600' : 'text-amber-500 hover:text-amber-600'}`}>
          🛡️ 合规检测
          <span className={`px-1 py-px rounded text-[10px] ${summary.isRisky ? 'bg-red-100 text-red-600' : 'bg-amber-100 text-amber-600'}`}>
            {summary.total} {summary.isRisky ? '处风险' : '处注意'}
          </span>
          <span className="text-[10px] text-gray-300">{show ? '▴' : '▾'}</span>
        </button>
      </div>

      {show && (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-1.5">
            {categoryKeys.map(cat => {
              const info = CATEGORIES[cat];
              const count = summary.byCategory[cat];
              return (
                <span key={cat} className={`text-[10px] px-1.5 py-0.5 rounded ${
                  info?.severity === 'high' ? 'bg-red-50 text-red-600 border border-red-100' : 'bg-amber-50 text-amber-600 border border-amber-100'
                }`}>{info?.label || cat} ×{count}</span>
              );
            })}
          </div>
          <div className="max-h-48 overflow-y-auto space-y-1">
            {matches.map((m, i) => (
              <div key={i} className="flex items-start gap-2 text-xs bg-gray-50 dark:bg-gray-700/50 rounded px-2 py-1">
                <span className={`font-mono font-medium whitespace-nowrap mt-px ${m.severity === 'high' ? 'text-red-500' : 'text-amber-500'}`}>"{m.word}"</span>
                <span className="text-gray-400 flex-shrink-0">→</span>
                <span className="text-gray-500 dark:text-gray-400">{m.reason}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function AigcReminder() {
  const [dismissed, setDismissed] = useState(false);
  if (dismissed) return null;
  return (
    <div className="mt-3 pt-3 border-t border-gray-100 dark:border-gray-700 flex items-center gap-2 text-xs">
      <span className="text-amber-600 dark:text-amber-400">⚠️</span>
      <span className="text-gray-500 dark:text-gray-400 flex-1">
        发布时请在小红书勾选 <b className="text-amber-600">"包含AI合成内容"</b>，这是2026年平台强制要求
      </span>
      <button onClick={() => setDismissed(true)} className="text-gray-300 hover:text-gray-500 flex-shrink-0">✕</button>
    </div>
  );
}

export function SaveTemplateButton({ content, title }) {
  const [show, setShow] = useState(false);
  const [name, setName] = useState((title || '').slice(0, 30));
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  const handleSave = async () => {
    if (!name.trim()) return;
    setSaving(true);
    try {
      await api.createTemplate({ name: name.trim(), content, category: '自定义' });
      setShow(false);
      toast.success('已保存为自定义模板');
    } catch (err) {
      toast.error(err.message || '保存失败');
    } finally { setSaving(false); }
  };

  if (!show) return <button onClick={() => setShow(true)} className="text-xs text-gray-400 hover:text-xhs whitespace-nowrap">📋 存模板</button>;
  return (
    <div className="flex items-center gap-1">
      <input value={name} onChange={e => setName(e.target.value)}
        className="text-xs border border-gray-200 rounded px-1 py-0.5 w-24"
        placeholder="模板名称"
        onKeyDown={e => { if (e.key === 'Enter') handleSave(); if (e.key === 'Escape') setShow(false); }} />
      <button onClick={handleSave} disabled={saving} className="text-xs bg-xhs text-white px-1.5 py-0.5 rounded">{saving ? '...' : '✓'}</button>
      <button onClick={() => setShow(false)} className="text-xs text-gray-400">✕</button>
    </div>
  );
}

/** Extract title from AI-generated result (various formats) */
export function extractTitle(text) {
  if (!text) return '';
  const patterns = [
    /【标题】\s*(.+)/,
    /标题[：:]\s*(.+)/,
    /^#+\s+(.+)/m,
    /^(.{10,40})$/m,
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (m) return m[1].trim().slice(0, 80);
  }
  return text.slice(0, 40);
}

export const STYLES = [
  { id: '推荐', icon: '🌟', label: '好物推荐' },
  { id: '教程', icon: '📖', label: '干货教程' },
  { id: '测评', icon: '📊', label: '真实测评' },
  { id: 'vlog', icon: '🎬', label: '生活分享' },
  { id: '探店', icon: '📍', label: '探店打卡' },
];

export const STYLE_PLACEHOLDERS = {
  '推荐': '例如：推荐一款平价好用的洗面奶，适合学生党...',
  '教程': '例如：手把手教你画日常通勤妆，5分钟搞定...',
  '测评': '例如：实测三款热门防晒霜，到底哪个不踩雷...',
  'vlog': '例如：周末在家做了一桌菜，记录治愈的一天...',
  '探店': '例如：南京西路新开的咖啡店，隐藏在小巷子里...',
};

export const REWRITE_STYLES = [
  { id: '全新视角', label: '全新视角' },
  { id: '更接地气', label: '更接地气' },
  { id: '更专业深度', label: '更专业深度' },
  { id: '更轻松有趣', label: '更轻松有趣' },
  { id: '干货浓缩', label: '干货浓缩' },
];

export function LoadingSpinner({ text = 'AI 正在处理...' }) {
  return (
    <div className="flex items-center justify-center py-16">
      <div className="animate-spin w-6 h-6 border-2 border-xhs border-t-transparent rounded-full mr-3" />
      <span className="text-gray-400">{text}</span>
    </div>
  );
}

function copyText(text, onDone) {
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text).then(() => { if (onDone) onDone(); }).catch(() => {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed'; ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select(); document.execCommand('copy');
      document.body.removeChild(ta);
      if (onDone) onDone();
    });
  } else {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed'; ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select(); document.execCommand('copy');
    document.body.removeChild(ta);
    if (onDone) onDone();
  }
}

export function HumanizeButton({ content, onDone }) {
  const [loading, setLoading] = useState(false);
  const toast = useToast();

  const handleHumanize = async () => {
    setLoading(true);
    let text = '';
    try {
      await api.stream.humanize({ content }, {
        onToken: (t) => { text += t; },
      });
      if (onDone) onDone(text);
      toast.success('已去AI味，更像真人写的了');
    } catch (err) {
      toast.error(err.message || '去AI味失败');
    } finally { setLoading(false); }
  };

  return (
    <button onClick={handleHumanize} disabled={loading}
      className="text-xs text-amber-500 hover:text-amber-600 font-medium whitespace-nowrap">
      {loading ? '润色中...' : '✨ 去AI味'}
    </button>
  );
}

export function FavoriteButton({ title, content, type }) {
  const [starred, setStarred] = useState(false);
  const toast = useToast();

  const handleStar = async () => {
    try {
      await api.addFavorite({ title: (title || '').slice(0, 100), content, type: type || 'note' });
      setStarred(true);
      toast.success('已收藏 ⭐');
    } catch (err) {
      toast.error(err.message || '收藏失败');
    }
  };

  if (starred) return <span className="text-xs text-amber-400 whitespace-nowrap">⭐ 已收藏</span>;
  return <button onClick={handleStar} className="text-xs text-gray-400 hover:text-amber-400 whitespace-nowrap">☆ 收藏</button>;
}

export function ScoreBar({ text }) {
  if (!text) return null;
  const hasEmoji = (text.match(/[\p{Emoji}]/gu) || []).length;
  const hasQuestion = /[？?]/.test(text);
  const hasCTA = /(关注|点赞|收藏|评论|转发|试试|快去|赶紧|记得)/.test(text);
  const hasStructure = (text.match(/[#\-\*•\d+\.、]/g) || []).length;
  const length = text.length;

  const titleScore = Math.min(100, 40 + (hasEmoji > 0 ? 20 : 0) + (length > 20 ? 20 : length > 10 ? 10 : 0) + (hasQuestion ? 20 : 0));
  const structureScore = Math.min(100, 30 + (hasStructure > 3 ? 40 : hasStructure > 1 ? 25 : 0) + (length > 200 ? 30 : length > 100 ? 15 : 0));
  const engagementScore = Math.min(100, 20 + (hasQuestion ? 25 : 0) + (hasCTA ? 35 : 0) + (hasEmoji > 1 ? 20 : 0));

  const items = [
    { label: '标题吸引力', score: titleScore, color: 'bg-pink-500' },
    { label: '结构完整度', score: structureScore, color: 'bg-blue-500' },
    { label: '互动引导', score: engagementScore, color: 'bg-amber-500' },
  ];

  return (
    <div className="mt-3 pt-3 border-t border-gray-100 dark:border-gray-700">
      <p className="text-xs text-gray-400 mb-2">📊 内容评分</p>
      <div className="grid grid-cols-3 gap-3">
        {items.map(item => (
          <div key={item.label}>
            <div className="flex items-center justify-between mb-0.5">
              <span className="text-[10px] text-gray-500 dark:text-gray-400">{item.label}</span>
              <span className="text-[10px] font-medium text-gray-700 dark:text-gray-300">{item.score}</span>
            </div>
            <div className="h-1.5 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
              <div className={`h-full ${item.color} rounded-full transition-all`} style={{ width: `${item.score}%` }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ResultCard({ result, loading, emptyText, onSave, saveLabel, scheduleTitle, onHumanize }) {
  const toast = useToast();
  const [history, setHistory] = useState([]); // undo stack
  const [future, setFuture] = useState([]); // redo stack
  const [override, setOverride] = useState(null); // current override (humanized, etc.)

  const displayText = override || result;
  const canUndo = history.length > 0;
  const canRedo = future.length > 0;

  const pushVersion = (newText) => {
    setHistory(prev => [...prev, override || result]);
    setFuture([]);
    setOverride(newText);
    if (onHumanize) onHumanize(newText);
  };

  const undo = () => {
    if (!canUndo) return;
    const prev = history[history.length - 1];
    setHistory(prev => prev.slice(0, -1));
    setFuture(prev => [...prev, override]);
    setOverride(prev === result ? null : prev);
  };

  const redo = () => {
    if (!canRedo) return;
    const next = future[future.length - 1];
    setFuture(prev => prev.slice(0, -1));
    setHistory(prev => [...prev, override || result]);
    setOverride(next);
  };

  const reset = () => {
    setHistory([]);
    setFuture([]);
    setOverride(null);
  };

  const isModified = !!override;

  return (
    <div className="card">
      <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <h3 className="font-semibold text-sm">{isModified ? '生成结果（已修改）' : '生成结果'}</h3>
          {canUndo && <button onClick={undo} className="text-xs text-gray-400 hover:text-gray-600 dark:hover:text-gray-300" title="撤销">↩</button>}
          {canRedo && <button onClick={redo} className="text-xs text-gray-400 hover:text-gray-600 dark:hover:text-gray-300" title="重做">↪</button>}
          {isModified && <button onClick={reset} className="text-xs text-gray-300 hover:text-gray-500" title="恢复原文">✕</button>}
        </div>
        <div className="flex gap-1.5 items-center flex-wrap">
          {result && <FavoriteButton title={scheduleTitle || ''} content={displayText} />}
          {result && <HumanizeButton content={displayText} onDone={pushVersion} />}
          {result && <SaveTemplateButton title={scheduleTitle || ''} content={displayText} />}
          {result && <ScheduleButton title={scheduleTitle || ''} content={displayText} />}
          {result && onSave && (
            <button onClick={onSave} className="text-xs text-gray-400 hover:text-xhs dark:hover:text-xhs">{saveLabel || '💾 保存'}</button>
          )}
          {result && <button onClick={() => copyText(displayText, () => toast.success('已复制到剪贴板'))} className="text-xs text-xhs">复制全文</button>}
          {result && <button onClick={() => exportMarkdown(displayText, scheduleTitle || '小红书笔记')} className="text-xs text-gray-400 hover:text-xhs dark:hover:text-xhs">📄 导出MD</button>}
        </div>
      </div>
      {loading ? <LoadingSpinner /> :
       displayText ? (
         <>
           <div className="prose prose-sm max-w-none whitespace-pre-wrap text-gray-700 dark:text-gray-300 leading-relaxed">{displayText}</div>
           <ScoreBar text={displayText} />
           <SensitiveCheck text={displayText} />
           <AigcReminder />
         </>
       ) :
       <p className="text-gray-400 text-sm text-center py-16">{emptyText}</p>}
    </div>
  );
}

export function RestorePrompt({ onRestore, onDismiss }) {
  return (
    <div className="bg-blue-50 border border-blue-200 rounded-lg px-3 py-2 flex items-center justify-between text-sm">
      <span className="text-blue-700">📝 检测到未保存的草稿</span>
      <div className="flex gap-2">
        <button onClick={onRestore} className="text-xs bg-blue-500 text-white px-3 py-1 rounded font-medium">恢复</button>
        <button onClick={onDismiss} className="text-xs text-blue-400 hover:text-blue-600">忽略</button>
      </div>
    </div>
  );
}

export function ScheduleButton({ title, content }) {
  const [show, setShow] = useState(false);
  const [date, setDate] = useState('');
  const [time, setTime] = useState('09:00');
  const [saving, setSaving] = useState(false);
  const toast = useToast();
  const handleSchedule = async () => {
    if (!date) return toast.warning('请选择日期');
    setSaving(true);
    try {
      await api.createSchedule({ title: (title || '').substring(0, 50), content, scheduledDate: date, scheduledTime: time });
      setShow(false);
      toast.success('已添加到内容日历，到时间会提醒你～');
    } catch (err) {
      toast.error(err.message || '添加失败');
    } finally { setSaving(false); }
  };
  if (!show) return <button onClick={() => setShow(true)} className="text-xs text-gray-400 hover:text-xhs whitespace-nowrap">📅 定时</button>;
  return (
    <div className="flex items-center gap-1">
      <input type="date" value={date} onChange={e => setDate(e.target.value)} className="text-xs border border-gray-200 rounded px-1 py-0.5 w-28" />
      <input type="time" value={time} onChange={e => setTime(e.target.value)} className="text-xs border border-gray-200 rounded px-1 py-0.5 w-16" />
      <button onClick={handleSchedule} disabled={saving} className="text-xs bg-xhs text-white px-1.5 py-0.5 rounded">{saving ? '...' : '✓'}</button>
      <button onClick={() => setShow(false)} className="text-xs text-gray-400">✕</button>
    </div>
  );
}
