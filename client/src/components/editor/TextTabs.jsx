import React, { useState, useEffect, useRef, useCallback } from 'react';
import { api } from '../../api';
import { STYLES, STYLE_PLACEHOLDERS, REWRITE_STYLES, ResultCard, LoadingSpinner, RestorePrompt, extractTitle } from './shared';
import TemplateModal from '../TemplateModal';
import useAutoSave from '../../hooks/useAutoSave';

export function NoteTab({ user, toast, doStreamApi, loading, saveDraft, initialValues, submitRef, setError }) {
  const [topic, setTopic] = useState('');
  const [style, setStyle] = useState('推荐');
  const [result, setResult] = useState('');
  const [showTemplates, setShowTemplates] = useState(false);
  const [multiAngle, setMultiAngle] = useState(false);
  const [multiResults, setMultiResults] = useState(null);
  const [batchMode, setBatchMode] = useState(false);
  const [batchResults, setBatchResults] = useState(null);
  const [batchLoading, setBatchLoading] = useState(false);
  const [templateStructure, setTemplateStructure] = useState('');
  const batchAbortRef = useRef(null);
  const autoSave = useAutoSave('note_topic', topic);
  // Inline optimization
  const [inlineTitles, setInlineTitles] = useState(null);
  const [inlineTags, setInlineTags] = useState(null);
  const [inlineLoading, setInlineLoading] = useState('');

  useEffect(() => {
    if (initialValues?.input) {
      setTopic(initialValues.input);
      if (initialValues?.content) setResult(initialValues.content);
    }
  }, [initialValues]);

  useEffect(() => { submitRef && (submitRef.current = handleGenerate); }, [topic, style, multiAngle, batchMode]);

  useEffect(() => () => { if (batchAbortRef.current) batchAbortRef.current.abort(); }, []);

  const runBatch = useCallback(async () => {
    const topics = topic.split('\n').map(t => t.trim()).filter(Boolean);
    if (topics.length === 0) return;
    setBatchLoading(true);
    setBatchResults([]);
    setError('');
    const abortController = new AbortController();
    batchAbortRef.current = abortController;
    const results = [];
    try {
      for (let i = 0; i < topics.length; i++) {
        if (abortController.signal.aborted) break;
        const t = topics[i];
        let text = '';
        try {
          await api.stream.generateNote({ topic: t, style, structure: templateStructure }, {
            onToken: (token) => { text += token; },
            signal: abortController.signal,
          });
        } catch (err) {
          if (err.name === 'AbortError') break;
          throw err;
        }
        const titleMatch = text.match(/标题[：:]\s*(.+)/);
        const bodyMatch = text.match(/正文[：:]\s*([\s\S]*?)(?=标签[：:]|$)/);
        const tagsMatch = text.match(/标签[：:]\s*(.+)/);
        results.push({
          topic: t,
          title: titleMatch ? titleMatch[1].trim() : '',
          body: bodyMatch ? bodyMatch[1].trim() : text.trim(),
          tags: tagsMatch ? tagsMatch[1].trim() : '',
        });
        setBatchResults([...results]);
      }
    } catch (err) {
      setError(err.message || '批量生成失败');
    } finally {
      setBatchLoading(false);
      batchAbortRef.current = null;
    }
  }, [topic, style, setError]);

  const handleGenerate = () => {
    autoSave.clearSaved();
    if (batchMode) {
      runBatch();
    } else if (multiAngle) {
      doStreamApi((cb) => api.stream.multiAngle({ topic, style, structure: templateStructure }, cb), (text) => {
        const angles = [];
        const parts = text.split(/【(教程向|测评向|故事向)/);
        for (let i = 1; i < parts.length; i += 2) {
          const angleName = parts[i];
          const angleContent = parts[i + 1] || '';
          const titleMatch = angleContent.match(/标题[：:]\s*(.+)/);
          const bodyMatch = angleContent.match(/正文[：:]\s*([\s\S]*?)(?=标签[：:]|$)/);
          const tagsMatch = angleContent.match(/标签[：:]\s*(.+)/);
          angles.push({
            name: angleName,
            title: titleMatch ? titleMatch[1].trim() : '',
            body: bodyMatch ? bodyMatch[1].trim() : angleContent.trim(),
            tags: tagsMatch ? tagsMatch[1].trim() : '',
          });
        }
        setMultiResults(angles.length >= 3 ? angles : null);
      }, 'multiAngle');
    } else {
      doStreamApi((cb) => api.stream.generateNote({ topic, style, structure: templateStructure }, cb), setResult, 'note');
    }
  };

  const handleInlineTitle = async () => {
    if (!result) return;
    setInlineLoading('title');
    const titleMatch = result.match(/标题[：:]\s*(.+)/);
    const title = titleMatch ? titleMatch[1].trim() : topic;
    try {
      const data = await api.optimizeTitle({ title });
      setInlineTitles(data.titles || []);
    } catch (err) { toast.error(err.message || '优化失败'); }
    finally { setInlineLoading(''); }
  };
  const handleInlineTags = async () => {
    if (!result) return;
    setInlineLoading('tags');
    try {
      const data = await api.generateHashtags({ topic: result });
      setInlineTags(data.hashtags || []);
    } catch (err) { toast.error(err.message || '生成失败'); }
    finally { setInlineLoading(''); }
  };

  const copy = (text) => {
    navigator.clipboard?.writeText(text).then(() => toast.success('已复制')).catch(() => {});
  };

  return (
    <div className="space-y-4">
      <div className="card space-y-4">
        <div className="flex flex-wrap gap-4">
          <div className="flex-1 min-w-[200px]">
            <label className="block text-sm font-medium text-gray-700 mb-1">选择风格</label>
            <div className="flex flex-wrap gap-2">
              {STYLES.map(s => (
                <button key={s.id} onClick={() => setStyle(s.id)}
                  className={`px-3 py-1.5 rounded-full text-sm transition-colors ${style === s.id ? 'bg-xhs text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>
                  {s.icon} {s.label}</button>
              ))}
            </div>
          </div>
        </div>
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-sm font-medium text-gray-700">{batchMode ? '主题列表（每行一个）' : '主题 / 产品名称'}</label>
            <button onClick={() => setShowTemplates(true)} className="text-xs text-xhs font-medium hover:underline">📋 从模板开始</button>
          </div>
          {autoSave.savedValue && !topic && (
            <RestorePrompt onRestore={() => setTopic(autoSave.savedValue)} onDismiss={autoSave.dismissRestore} />
          )}
          <textarea className={`input-field resize-none ${batchMode ? 'h-40' : 'h-32'}`} value={topic} onChange={e => setTopic(e.target.value)}
            placeholder={batchMode ? '每行一个主题，AI 逐个生成笔记\n\n例如：\n敏感肌适合什么洗面奶\n学生党平价口红推荐\n秋冬穿搭小心机' : (STYLE_PLACEHOLDERS[style] || STYLE_PLACEHOLDERS['推荐'])} />
          {batchMode && topic.trim() && (
            <p className="text-xs text-gray-400 mt-1">识别到 {topic.split('\n').filter(Boolean).length} 个主题</p>
          )}
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={multiAngle} onChange={e => { setMultiAngle(e.target.checked); if (e.target.checked) setBatchMode(false); setResult(''); setMultiResults(null); setBatchResults(null); }}
              className="w-4 h-4 text-xhs rounded" />
            <span className="text-sm text-gray-600">一题3篇（教程向 + 测评向 + 故事向）</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={batchMode} onChange={e => { setBatchMode(e.target.checked); if (e.target.checked) setMultiAngle(false); setResult(''); setMultiResults(null); setBatchResults(null); }}
              className="w-4 h-4 text-xhs rounded" />
            <span className="text-sm text-gray-600">批量模式（多主题同时生成）</span>
          </label>
        </div>
        <button onClick={handleGenerate}
          disabled={!!loading || !topic.trim()} className="btn-primary w-full">
          {loading === 'note' ? 'AI 生成中...' : loading === 'multiAngle' ? 'AI 创作3篇中...' : batchLoading ? `AI 批量处理中...` : multiAngle ? '🚀 一键生成3篇' : batchMode ? `🚀 批量生成 ${topic.split('\n').filter(Boolean).length || 0} 篇` : '一键生成笔记'}
        </button>
      </div>

      {loading === 'multiAngle' ? <LoadingSpinner text="AI 正在从3个角度创作..." /> :
       batchLoading ? <LoadingSpinner text={`AI 正在逐个生成 ${topic.split('\n').filter(Boolean).length} 个主题的笔记...`} /> :
       multiResults ? (
        <div className="grid md:grid-cols-3 gap-4">
          {multiResults.map((item, i) => (
            <div key={i} className="card space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-sm">{item.name.includes('教程') ? '📖' : item.name.includes('测评') ? '📊' : '💬'} {item.name}</h3>
                <button onClick={() => copy(`${item.title}\n\n${item.body}\n\n${item.tags}`)} className="text-xs text-xhs">复制</button>
              </div>
              <p className="text-sm font-medium text-gray-800">{item.title}</p>
              <p className="text-xs text-gray-600 whitespace-pre-wrap leading-relaxed">{item.body}</p>
              <p className="text-xs text-xhs">{item.tags}</p>
              <button onClick={() => saveDraft(item.title, item.body, 'note')} className="text-xs text-gray-400 hover:text-xhs">💾 保存这篇</button>
            </div>
          ))}
        </div>
      ) : batchResults ? (
        <div className="grid md:grid-cols-2 gap-4">
          {batchResults.map((item, i) => (
            <div key={i} className="card space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-sm">📝 {item.topic.slice(0, 20)}{item.topic.length > 20 ? '...' : ''}</h3>
                <div className="flex gap-1">
                  <button onClick={() => copy(`${item.title}\n\n${item.body}\n\n${item.tags}`)} className="text-xs text-xhs">复制</button>
                  <button onClick={() => saveDraft(item.title, item.body, 'note')} className="text-xs text-gray-400 hover:text-xhs">💾</button>
                </div>
              </div>
              {item.title && <p className="text-sm font-medium text-gray-800">{item.title}</p>}
              <p className="text-xs text-gray-600 whitespace-pre-wrap leading-relaxed line-clamp-6">{item.body}</p>
              {item.tags && <p className="text-xs text-xhs">{item.tags}</p>}
            </div>
          ))}
        </div>
      ) : (
        <ResultCard result={result} loading={loading === 'note'} emptyText="输入主题，选择风格，AI 帮你生成爆款笔记"
          onSave={() => saveDraft(extractTitle(result) || topic, result, 'note')} scheduleTitle={extractTitle(result) || topic} />
      )}
      {/* Inline optimization — one-click title/hashtag from result */}
      {result && !inlineTitles && !inlineTags && (
        <div className="flex gap-2">
          <button onClick={handleInlineTitle} disabled={inlineLoading === 'title'}
            className="text-xs bg-white border border-gray-200 rounded-lg px-3 py-1.5 hover:border-xhs/30 hover:text-xhs transition-colors">
            {inlineLoading === 'title' ? '优化中...' : '💡 优化标题'}
          </button>
          <button onClick={handleInlineTags} disabled={inlineLoading === 'tags'}
            className="text-xs bg-white border border-gray-200 rounded-lg px-3 py-1.5 hover:border-xhs/30 hover:text-xhs transition-colors">
            {inlineLoading === 'tags' ? '生成中...' : '🏷️ 生成标签'}
          </button>
        </div>
      )}
      {inlineLoading === 'title' && <LoadingSpinner text="AI 正在优化标题..." />}
      {inlineTitles && (
        <div className="card">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold text-sm">💡 标题优化结果</h3>
            <button onClick={() => setInlineTitles(null)} className="text-xs text-gray-400 hover:text-gray-600">收起</button>
          </div>
          <div className="space-y-2">
            {inlineTitles.map((t, i) => (
              <div key={i} className="flex items-center gap-2 p-3 bg-gray-50 rounded-lg group">
                <span className="text-xs text-gray-300">{i + 1}</span>
                <span className="flex-1 text-sm">{t}</span>
                <button onClick={() => { navigator.clipboard?.writeText(t).then(() => toast.success('已复制到剪贴板')); }}
                  className="text-xs text-xhs opacity-0 group-hover:opacity-100 transition-opacity">复制</button>
              </div>
            ))}
          </div>
        </div>
      )}
      {inlineLoading === 'tags' && <LoadingSpinner text="AI 正在生成标签..." />}
      {inlineTags && (
        <div className="card">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold text-sm">🏷️ 推荐标签</h3>
            <button onClick={() => setInlineTags(null)} className="text-xs text-gray-400 hover:text-gray-600">收起</button>
          </div>
          <div className="flex flex-wrap gap-2">
            {inlineTags.map((t, i) => (
              <span key={i} className="text-xs bg-xhs/5 text-xhs border border-xhs/10 rounded-full px-3 py-1">
                #{t}
              </span>
            ))}
            <button onClick={() => { navigator.clipboard?.writeText(inlineTags.map(t => '#' + t).join(' ')).then(() => toast.success('标签已复制')); }}
              className="text-xs text-gray-400 hover:text-xhs underline">一键复制全部</button>
          </div>
        </div>
      )}
      {showTemplates && <TemplateModal onClose={() => setShowTemplates(false)} onSelect={(tpl) => { setTopic(tpl.titleHint); setTemplateStructure(tpl.structure); setShowTemplates(false); }} />}
    </div>
  );
}

export function TitleTab({ user, toast, doApi, loading, saveDraft, initialValues }) {
  const [origTitle, setOrigTitle] = useState('');

  useEffect(() => {
    if (initialValues?.input) setOrigTitle(initialValues.input);
  }, [initialValues]);
  const [optTitles, setOptTitles] = useState([]);

  return (
    <div className="grid md:grid-cols-2 gap-6">
      <div className="card space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">原标题</label>
          <input className="input-field" value={origTitle} onChange={e => setOrigTitle(e.target.value)} placeholder="输入你的标题，AI 帮你优化" />
        </div>
        <button onClick={() => doApi(() => api.optimizeTitle({ title: origTitle }), d => setOptTitles(d.titles), 'title')}
          disabled={!!loading || !origTitle.trim()} className="btn-primary w-full">
          {loading === 'title' ? '优化中...' : '优化标题'}
        </button>
      </div>
      <div className="card">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-semibold">优化结果</h3>
          {optTitles.length > 0 && <button onClick={() => saveDraft(origTitle, optTitles.join('\n'), 'title')} className="text-xs text-gray-400 hover:text-xhs">💾 保存</button>}
        </div>
        {optTitles.length > 0 ? (
          <div className="space-y-2">
            {optTitles.map((t, i) => (
              <div key={i} className="flex items-center gap-2 p-3 bg-gray-50 rounded-lg group">
                <span className="text-xs text-gray-300">{i + 1}</span>
                <span className="flex-1 text-sm">{t}</span>
                <button onClick={() => { navigator.clipboard?.writeText(t).then(() => toast.success('已复制到剪贴板')); }}
                  className="text-xs text-xhs opacity-0 group-hover:opacity-100">复制</button>
              </div>
            ))}
          </div>
        ) : <ResultCard result={null} loading={loading === 'title'} emptyText="输入标题后生成" />}
      </div>
    </div>
  );
}

export function HashtagTab({ user, toast, doApi, loading, saveDraft, initialValues }) {
  const [htTopic, setHtTopic] = useState('');

  useEffect(() => {
    if (initialValues?.input) setHtTopic(initialValues.input);
  }, [initialValues]);
  const [hashtags, setHashtags] = useState([]);

  return (
    <div className="grid md:grid-cols-2 gap-6">
      <div className="card space-y-4">
        <input className="input-field" value={htTopic} onChange={e => setHtTopic(e.target.value)} placeholder="输入主题或关键词" />
        <button onClick={() => doApi(() => api.generateHashtags({ topic: htTopic }), d => setHashtags(d.hashtags), 'hashtag')}
          disabled={!!loading || !htTopic.trim()} className="btn-primary w-full">
          {loading === 'hashtag' ? '生成中...' : '生成标签'}
        </button>
      </div>
      <div className="card">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-semibold">推荐标签</h3>
          {hashtags.length > 0 && <button onClick={() => saveDraft(htTopic, hashtags.join(' '), 'hashtags')} className="text-xs text-gray-400 hover:text-xhs">💾 保存</button>}
        </div>
        {hashtags.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {hashtags.map((t, i) => <span key={i} className="bg-gray-100 text-gray-700 px-3 py-1.5 rounded-full text-sm">{t}</span>)}
          </div>
        ) : <p className="text-gray-400 text-sm text-center py-16">输入主题，AI 生成热门标签</p>}
      </div>
    </div>
  );
}

export function ExpandTab({ user, toast, doStreamApi, loading, saveDraft, initialValues, submitRef }) {
  const [outline, setOutline] = useState('');

  useEffect(() => {
    if (initialValues?.input) {
      setOutline(initialValues.input);
      if (initialValues?.content) setExpanded(initialValues.content);
    }
  }, [initialValues]);

  const handleGenerate = () => doStreamApi((cb) => api.stream.expandOutline({ outline }, cb), setExpanded, 'expand');
  useEffect(() => { submitRef && (submitRef.current = handleGenerate); }, [outline]);
  const [expanded, setExpanded] = useState('');

  return (
    <div className="grid md:grid-cols-2 gap-6">
      <div className="card space-y-4">
        <textarea className="input-field h-40 resize-none" value={outline} onChange={e => setOutline(e.target.value)}
          placeholder="输入大纲，AI 扩展成完整笔记\n\n1. 开头\n2. 正文\n3. 总结" />
        <button onClick={handleGenerate}
          disabled={!!loading || !outline.trim()} className="btn-primary w-full">
          {loading === 'expand' ? '扩写中...' : '扩写大纲'}
        </button>
      </div>
      <ResultCard result={expanded} loading={loading === 'expand'} emptyText="输入大纲，AI 帮你扩展成完整的爆款笔记"
        onSave={() => saveDraft(extractTitle(expanded) || outline, expanded, 'expand')} scheduleTitle={extractTitle(expanded) || outline} />
    </div>
  );
}

export function RewriteTab({ user, toast, doStreamApi, loading, saveDraft, initialValues, submitRef }) {
  const [rewriteIn, setRewriteIn] = useState('');
  const [rewriteStyle, setRewriteStyle] = useState('全新视角');
  const [rewriteOut, setRewriteOut] = useState('');

  useEffect(() => {
    if (initialValues?.input) {
      setRewriteIn(initialValues.input);
      if (initialValues?.content) setRewriteOut(initialValues.content);
    }
  }, [initialValues]);

  const handleGenerate = () => doStreamApi((cb) => api.stream.rewrite({ content: rewriteIn, style: rewriteStyle }, cb), setRewriteOut, 'rewrite');
  useEffect(() => { submitRef && (submitRef.current = handleGenerate); }, [rewriteIn, rewriteStyle]);

  return (
    <div className="grid md:grid-cols-2 gap-6">
      <div className="card space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">改写风格</label>
          <div className="flex flex-wrap gap-2">
            {REWRITE_STYLES.map(s => (
              <button key={s.id} onClick={() => setRewriteStyle(s.id)}
                className={`px-3 py-1.5 rounded-full text-sm transition-colors ${rewriteStyle === s.id ? 'bg-xhs text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>
                {s.label}</button>
            ))}
          </div>
        </div>
        <textarea className="input-field h-40 resize-none" value={rewriteIn} onChange={e => setRewriteIn(e.target.value)}
          placeholder="粘贴你的原文，AI 换个风格帮你改写..." />
        <button onClick={handleGenerate}
          disabled={!!loading || !rewriteIn.trim()} className="btn-primary w-full">
          {loading === 'rewrite' ? '改写中...' : '一键改写'}
        </button>
      </div>
      <ResultCard result={rewriteOut} loading={loading === 'rewrite'} emptyText="粘贴原文，选择风格，AI 帮你换个角度重新写"
        onSave={() => saveDraft(extractTitle(rewriteOut) || rewriteIn, rewriteOut, 'rewrite')} scheduleTitle={extractTitle(rewriteOut) || rewriteIn} />
    </div>
  );
}

export function CloneTab({ user, toast, doStreamApi, loading, saveDraft, initialValues, submitRef }) {
  const [cloneIn, setCloneIn] = useState('');
  const [cloneOut, setCloneOut] = useState('');

  useEffect(() => {
    if (initialValues?.content) {
      setCloneIn(initialValues.content);
    } else if (initialValues?.input) {
      setCloneIn(initialValues.input);
    }
  }, [initialValues]);

  const handleGenerate = () => doStreamApi((cb) => api.stream.cloneRewrite({ content: cloneIn }, cb), setCloneOut, 'clone');
  useEffect(() => { submitRef && (submitRef.current = handleGenerate); }, [cloneIn]);

  return (
    <div className="space-y-4">
      <div className="card space-y-4">
        <p className="text-sm text-gray-500">粘贴一篇小红书爆款笔记，AI 保留其爆款结构，内容 100% 重写，降重率 70%+</p>
        <textarea className="input-field h-48 resize-none" value={cloneIn} onChange={e => setCloneIn(e.target.value)}
          placeholder="粘贴你需要克隆改写的爆款笔记（至少50字）..." />
        <button onClick={handleGenerate}
          disabled={!!loading || cloneIn.length < 50} className="btn-primary">
          {loading === 'clone' ? 'AI 克隆改写中...' : '克隆改写'}
        </button>
      </div>
      <ResultCard result={cloneOut} loading={loading === 'clone'} emptyText="粘贴爆款笔记，AI 复用结构 + 重写内容 = 属于你的新爆款"
        onSave={() => saveDraft(extractTitle(cloneOut) || '克隆改写', cloneOut, 'clone_rewrite')} scheduleTitle={extractTitle(cloneOut) || '克隆改写'} />
    </div>
  );
}

export function CommentReplyTab({ user, toast, doStreamApi, loading, saveDraft }) {
  const [postContent, setPostContent] = useState('');
  const [comment, setComment] = useState('');
  const [result, setResult] = useState('');

  const parseReplies = (text) => {
    const replies = [];
    const parts = text.split(/【(友好亲切|幽默调皮|专业走心)/);
    for (let i = 1; i < parts.length; i += 2) {
      replies.push({ style: parts[i], text: (parts[i + 1] || '').trim() });
    }
    return replies.length >= 3 ? replies : null;
  };

  const replies = result ? parseReplies(result) : null;

  return (
    <div className="space-y-4">
      <div className="card space-y-4">
        <p className="text-sm text-gray-500">输入你的笔记内容和粉丝评论，AI 生成3种风格的回复，帮你维护互动率</p>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">帖子内容（可选）</label>
          <textarea className="input-field h-20 resize-none" value={postContent} onChange={e => setPostContent(e.target.value)}
            placeholder="粘贴你的笔记内容，AI 会根据帖子内容生成更贴切的回复..." />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">粉丝评论 *</label>
          <textarea className="input-field h-20 resize-none" value={comment} onChange={e => setComment(e.target.value)}
            placeholder="粘贴粉丝的评论，例如：这个适合油皮吗？干皮用了会起皮吗？" />
        </div>
        <button onClick={() => doStreamApi((cb) => api.stream.commentReply({ postContent, comment }, cb), setResult, 'commentreply')}
          disabled={!!loading || !comment.trim()} className="btn-primary w-full">
          {loading === 'commentreply' ? 'AI 回复中...' : '💬 生成回复'}
        </button>
      </div>

      {loading === 'commentreply' ? <LoadingSpinner text="AI 正在生成回复..." /> :
       replies ? (
        <div className="grid md:grid-cols-3 gap-4">
          {replies.map((r, i) => (
            <div key={i} className="card space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-sm">
                  {r.style === '友好亲切' ? '😊' : r.style === '幽默调皮' ? '😄' : '💡'} {r.style}
                </h3>
                <button onClick={() => { navigator.clipboard?.writeText(r.text).then(() => toast.success('已复制')); }}
                  className="text-xs text-xhs">复制</button>
              </div>
              <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">{r.text}</p>
            </div>
          ))}
        </div>
      ) : result ? (
        <ResultCard result={result} loading={false} emptyText=""
          onSave={() => saveDraft(comment, result, 'comment_reply')} scheduleTitle={comment} />
      ) : (
        <div className="card"><p className="text-gray-400 text-sm text-center py-12">💬 输入评论，AI 帮你回复粉丝</p></div>
      )}
    </div>
  );
}
