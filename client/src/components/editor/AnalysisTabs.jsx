import React, { useState, useEffect, useMemo } from 'react';
import { api } from '../../api';
import { ResultCard } from './shared';
import { scanSensitive, getScanSummary } from '../../utils/sensitiveWords';

export function AnalyzeTab({ user, toast, doStreamApi, loading, saveDraft, initialValues }) {
  const [analyzeIn, setAnalyzeIn] = useState('');
  const [analyzeOut, setAnalyzeOut] = useState('');

  useEffect(() => {
    if (initialValues?.input) {
      setAnalyzeIn(initialValues.input);
      if (initialValues?.content) setAnalyzeOut(initialValues.content);
    }
  }, [initialValues]);

  return (
    <div className="space-y-4">
      <div className="card space-y-4">
        <textarea className="input-field h-40 resize-none" value={analyzeIn} onChange={e => setAnalyzeIn(e.target.value)}
          placeholder="粘贴一篇笔记，AI 分析爆款潜力和改进点..." />
        <button onClick={() => doStreamApi((cb) => api.stream.analyze({ content: analyzeIn }, cb), setAnalyzeOut, 'analyze')}
          disabled={!!loading || !analyzeIn.trim()} className="btn-primary">
          {loading === 'analyze' ? '分析中...' : '分析爆款潜力'}
        </button>
      </div>
      <ResultCard result={analyzeOut} loading={loading === 'analyze'} emptyText="粘贴笔记内容，AI 给你评分 + 改进建议"
        onSave={() => saveDraft(analyzeIn, analyzeOut, 'analysis')} scheduleTitle={analyzeIn} />
    </div>
  );
}

export function CompetitorTab({ user, toast, doStreamApi, loading, saveDraft, initialValues }) {
  const [compIn, setCompIn] = useState('');
  const [compOut, setCompOut] = useState('');

  useEffect(() => {
    if (initialValues?.input) {
      setCompIn(initialValues.input);
      if (initialValues?.content) setCompOut(initialValues.content);
    }
  }, [initialValues]);

  return (
    <div className="space-y-4">
      <div className="card space-y-4">
        <p className="text-sm text-gray-500">粘贴竞品博主的内容，AI 分析其爆款规律并给出可借鉴策略</p>
        <textarea className="input-field h-40 resize-none" value={compIn} onChange={e => setCompIn(e.target.value)}
          placeholder="粘贴竞品博主的笔记内容或主页介绍，AI 分析其爆款规律..." />
        <button onClick={() => doStreamApi((cb) => api.stream.competitorAnalysis({ content: compIn }, cb), setCompOut, 'competitor')}
          disabled={!!loading || !compIn.trim()} className="btn-primary">
          {loading === 'competitor' ? '分析中...' : '分析竞品'}
        </button>
      </div>
      <ResultCard result={compOut} loading={loading === 'competitor'} emptyText="分析竞品内容策略、标题套路、内容缺口，找到你的突破口"
        onSave={() => saveDraft(compIn, compOut, 'competitor')} scheduleTitle={compIn} />
    </div>
  );
}

export function DeconstructTab({ user, toast, doStreamApi, loading, saveDraft, initialValues }) {
  const [deconIn, setDeconIn] = useState('');
  const [deconOut, setDeconOut] = useState('');

  useEffect(() => {
    if (initialValues?.input) {
      setDeconIn(initialValues.input);
      if (initialValues?.content) setDeconOut(initialValues.content);
    }
  }, [initialValues]);

  return (
    <div className="space-y-4">
      <div className="card space-y-4">
        <p className="text-sm text-gray-500">粘贴一篇爆款笔记，AI 帮你拆解其钩子类型、内容框架、情绪节奏、可复用公式</p>
        <textarea className="input-field h-40 resize-none" value={deconIn} onChange={e => setDeconIn(e.target.value)}
          placeholder="粘贴一篇你看到的小红书爆款笔记，AI 拆解它的底层逻辑..." />
        <button onClick={() => doStreamApi((cb) => api.stream.deconstruct({ content: deconIn }, cb), setDeconOut, 'deconstruct')}
          disabled={!!loading || !deconIn.trim()} className="btn-primary">
          {loading === 'deconstruct' ? '拆解中...' : '拆解爆款逻辑'}
        </button>
      </div>
      <ResultCard result={deconOut} loading={loading === 'deconstruct'} emptyText="拆解爆款笔记的钩子、结构、节奏，提炼可复用公式"
        onSave={() => saveDraft(deconIn, deconOut, 'deconstruct')} scheduleTitle={deconIn} />
    </div>
  );
}

export function SensitiveTab({ user, toast, doApi, loading, saveDraft, initialValues }) {
  const [sensIn, setSensIn] = useState('');
  const [sensOut, setSensOut] = useState('');

  useEffect(() => {
    if (initialValues?.input) {
      setSensIn(initialValues.input);
      if (initialValues?.content) setSensOut(initialValues.content);
    }
  }, [initialValues]);

  const localSummary = useMemo(() => {
    const matches = scanSensitive(sensIn);
    return { matches, summary: getScanSummary(matches) };
  }, [sensIn]);

  return (
    <div className="space-y-4">
      <div className="card space-y-4">
        <textarea className="input-field h-40 resize-none" value={sensIn} onChange={e => setSensIn(e.target.value)}
          placeholder="粘贴你的笔记，AI 检测敏感词和违规风险..." />
        {sensIn.trim() && !localSummary.summary.isSafe && (
          <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg px-3 py-2">
            <div className="flex items-center gap-2 text-xs">
              <span>⚡</span>
              <span className="font-medium text-amber-700 dark:text-amber-400">本地词库检测：{localSummary.summary.total} 处可疑</span>
              <span className="text-amber-500 dark:text-amber-400">
                （{localSummary.summary.highCount} 处高风险 / {localSummary.summary.mediumCount} 处中风险）
              </span>
            </div>
            <div className="flex flex-wrap gap-1 mt-1.5">
              {localSummary.matches.slice(0, 8).map((m, i) => (
                <span key={i} className="text-[10px] bg-white dark:bg-gray-700 text-red-500 px-1.5 py-0.5 rounded border border-red-100 dark:border-red-800">
                  {m.word}
                </span>
              ))}
              {localSummary.matches.length > 8 && <span className="text-[10px] text-gray-400">+{localSummary.matches.length - 8}更多</span>}
            </div>
          </div>
        )}
        {sensIn.trim() && localSummary.summary.isSafe && (
          <p className="text-xs text-green-600">✅ 本地词库检测通过，未发现敏感词</p>
        )}
        <button onClick={() => doApi(() => api.checkSensitive({ content: sensIn }), d => setSensOut(d.content), 'sensitive')}
          disabled={!!loading || !sensIn.trim()} className="btn-primary">
          {loading === 'sensitive' ? 'AI 深度检测中...' : '🛡️ AI 深度审核'}
        </button>
        <p className="text-[10px] text-gray-400">本地词库即时扫描 + AI深度语义审核，双重保障</p>
      </div>
      <ResultCard result={sensOut} loading={loading === 'sensitive'} emptyText="AI 深度审核：敏感词、违规广告、平台禁忌"
        onSave={() => saveDraft(sensIn, sensOut, 'sensitive')} scheduleTitle={sensIn} />
    </div>
  );
}
