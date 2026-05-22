import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../App';
import { api } from '../api';
import { useToast } from '../components/Toast';
import useAiAction from '../hooks/useAiAction';
import InspirationFeed from '../components/InspirationFeed';
import PackageTab from '../components/editor/PackageTab';
import { NoteTab, TitleTab, HashtagTab, ExpandTab, RewriteTab, CloneTab, CommentReplyTab } from '../components/editor/TextTabs';
import { AnalyzeTab, CompetitorTab, DeconstructTab, SensitiveTab } from '../components/editor/AnalysisTabs';
import { CoverTab, ImageToNoteTab, BatchUnifyTab, MultiTab, VideoScriptTab } from '../components/editor/MediaTabs';

const MORE_GROUPS = [
  { label: '内容创作', items: [
    { id: 'note', label: '📝 写笔记' },
    { id: 'expand', label: '📄 扩写' },
    { id: 'rewrite', label: '🔄 改写' },
    { id: 'videoscript', label: '🎬 视频脚本' },
    { id: 'commentreply', label: '💬 评论回复' },
  ]},
  { label: '优化润色', items: [
    { id: 'title', label: '💡 标题优化' },
    { id: 'hashtag', label: '🏷️ 标签' },
    { id: 'multi', label: '🌐 多平台' },
  ]},
  { label: '分析审核', items: [
    { id: 'analyze', label: '📊 分析' },
    { id: 'competitor', label: '🔍 竞品' },
    { id: 'sensitive', label: '🛡️ 审核' },
  ]},
  { label: '媒体工具', items: [
    { id: 'img2note', label: '📷 图转笔记' },
    { id: 'batchunify', label: '🖼️ 统一风格' },
  ]},
];
const ALL_MORE_IDS = MORE_GROUPS.flatMap(g => g.items.map(i => i.id));

export default function Editor() {
  const { user, setUser } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const toast = useToast();
  const { error, setError, loading, setLoading, doApi, doStreamApi, retryRef, abort } = useAiAction();

  // Abort in-flight request on unmount
  useEffect(() => () => abort(), [abort]);

  const tabParam = params.get('tab');
  const [activeTab, setActiveTab] = useState(tabParam || 'package');
  const [showMore, setShowMore] = useState(tabParam && ALL_MORE_IDS.includes(tabParam));
  const [saving, setSaving] = useState(false);
  const [initialValues, setInitialValues] = useState({});
  const [inspireOpen, setInspireOpen] = useState(false);
  const [quickStartDismissed, setQuickStartDismissed] = useState(() => localStorage.getItem('qsDismissed') === '1');
  const [recentTopics, setRecentTopics] = useState([]);
  const submitRef = useRef(null);

  // Global keyboard shortcuts
  useEffect(() => {
    const handler = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        submitRef.current?.();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  const saveDraft = async (title, content, type) => {
    setSaving(true);
    try { await api.createDraft({ title, content, type }); toast.success('已保存到草稿箱'); }
    catch (err) { toast.error(err.message || '保存失败'); }
    finally { setSaving(false); }
  };

  // Load draft / reuse / topic
  const draftId = params.get('draft');
  const draftType = params.get('type');
  const reuseId = params.get('reuse');
  const topicParam = params.get('topic');

  const TYPE_TO_TAB = {
    package: 'package', clone_rewrite: 'clone', title: 'title',
    hashtags: 'hashtag', expand: 'expand', rewrite: 'rewrite',
    analysis: 'analyze', cover_prompt: 'cover', cover_image: 'cover',
    multi: 'multi', multi_platform: 'multi', sensitive: 'sensitive',
    sensitive_check: 'sensitive', competitor: 'competitor', deconstruct: 'deconstruct',
    video_script: 'videoscript', comment_reply: 'commentreply',
    img2note: 'img2note', batch_unify: 'batchunify',
  };

  useEffect(() => {
    api.getMe().then(d => setUser(d.user)).catch(err => console.error('getMe failed:', err));
    // Fetch recent topics for quick start
    api.getHistory({ limit: 4 }).then(d => {
      if (d.items?.length) setRecentTopics(d.items.slice(0, 4));
    }).catch(() => {});
    if (topicParam) {
      setActiveTab('note');
      setInitialValues({ type: 'note', input: decodeURIComponent(topicParam), content: '' });
    }
    if (draftId) {
      api.getDraft(draftId).then(draft => {
        const type = draftType || draft.type;
        setActiveTab(TYPE_TO_TAB[type] || 'note');
        setInitialValues({ type, input: draft.title || '', content: draft.content || '' });
      }).catch(err => console.error('getDraft failed:', err));
    }
    if (reuseId && !draftId) {
      api.getHistoryItem(reuseId).then(item => {
        setActiveTab(item.type === 'package' ? 'package' : item.type === 'clone_rewrite' ? 'clone' : 'note');
        setInitialValues({ type: item.type, input: item.input || '', content: item.content || '' });
      }).catch(err => console.error('getHistoryItem failed:', err));
    }
  }, [draftId, reuseId, draftType, topicParam]);

  const primaryTabs = [
    { id: 'package', label: '🚀 一键创作' },
    { id: 'clone', label: '🧬 克隆改写' },
    { id: 'deconstruct', label: '🔬 拆解' },
    { id: 'cover', label: '🎨 封面' },
  ];

  const sharedProps = { user, setUser, toast, navigate, loading, error, setError, setLoading, doApi, doStreamApi, retryRef, abort, saveDraft, saving, initialValues, submitRef };

  return (
    <div className="space-y-6">
      {user?.plan === 'free' && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg px-3 md:px-4 py-2 flex items-center justify-between gap-2">
          <span className="text-xs md:text-sm text-amber-700">剩余 {user?.credits} 次{user?.isGuest ? '试用' : '免费使用'}</span>
          {user?.isGuest ? (
            <button onClick={() => navigate('/register')} className="text-xs md:text-sm text-xhs font-medium whitespace-nowrap">免费注册</button>
          ) : (
            <button onClick={() => navigate('/pricing')} className="text-xs md:text-sm text-xhs font-medium whitespace-nowrap">升级无限次</button>
          )}
        </div>
      )}

      {!quickStartDismissed && (
        <div className="bg-gradient-to-r from-xhs/5 to-amber-50 border border-xhs/10 rounded-xl p-4">
          <div className="flex items-start justify-between mb-3">
            <div>
              <h3 className="font-semibold text-sm">👋 快速开始</h3>
              <p className="text-xs text-gray-400 mt-0.5">{user?.personaName ? `当前人设：${user.personaName}` : '设置人设可获得更精准的创作风格'}</p>
            </div>
            <button onClick={() => { setQuickStartDismissed(true); localStorage.setItem('qsDismissed', '1'); }} className="text-gray-300 hover:text-gray-500 text-xs">✕</button>
          </div>
          <div className="flex flex-wrap gap-2">
            {!user?.personaName && (
              <button onClick={() => navigate('/persona')} className="text-xs bg-white border border-gray-200 rounded-lg px-3 py-1.5 hover:border-xhs/30 hover:text-xhs transition-colors">
                🎭 设置创作人设
              </button>
            )}
            <button onClick={() => setActiveTab('package')} className="text-xs bg-white border border-gray-200 rounded-lg px-3 py-1.5 hover:border-xhs/30 hover:text-xhs transition-colors">
              🚀 一键创作
            </button>
            <button onClick={() => setInspireOpen(true)} className="text-xs bg-white border border-gray-200 rounded-lg px-3 py-1.5 hover:border-xhs/30 hover:text-xhs transition-colors">
              💡 看看灵感
            </button>
            {recentTopics.map((item, i) => (
              <button key={i} onClick={() => {
                setActiveTab('note');
                setInitialValues({ type: 'note', input: item.input || item.title || '', content: '' });
              }}
              className="text-xs bg-white border border-gray-200 rounded-lg px-3 py-1.5 hover:border-xhs/30 text-gray-500 hover:text-xhs transition-colors truncate max-w-[180px]"
              title={item.input || item.title}>
                🕐 {(item.input || item.title || '').slice(0, 20)}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Tabs — horizontally scrollable on mobile */}
      <div className="flex gap-1.5 items-center overflow-x-auto -mx-3 px-3 md:mx-0 md:px-0 pb-1">
        {primaryTabs.map(t => (
          <button key={t.id} onClick={() => setActiveTab(t.id)}
            className={`px-2.5 md:px-3.5 py-1.5 md:py-2 rounded-lg text-xs md:text-sm font-medium transition-all whitespace-nowrap flex-shrink-0 ${
              activeTab === t.id ? 'bg-xhs text-white shadow-sm' : 'bg-white text-gray-500 hover:bg-gray-100 border border-gray-200'
            }`}>{t.label}</button>
        ))}
        <span className="w-px h-6 bg-gray-200 mx-0.5 md:mx-1 flex-shrink-0" />
        <button onClick={() => setInspireOpen(!inspireOpen)}
          className={`px-2.5 md:px-3 py-1.5 md:py-2 rounded-lg text-xs md:text-sm font-medium transition-all border whitespace-nowrap flex-shrink-0 ${
            inspireOpen ? 'bg-amber-50 text-amber-600 border-amber-200' : 'bg-white text-gray-400 hover:text-amber-500 border-gray-200'
          }`}>💡 灵感</button>
        <button onClick={() => setShowMore(!showMore)}
          className={`px-2.5 md:px-3 py-1.5 md:py-2 rounded-lg text-xs md:text-sm font-medium transition-all border whitespace-nowrap flex-shrink-0 ${
            showMore ? 'bg-gray-100 text-gray-700' : 'bg-white text-gray-400 hover:text-gray-600 border-gray-200'
          }`}>更多工具 {showMore ? '▴' : '▾'}</button>
        <span className="hidden md:block text-[10px] text-gray-300 ml-auto">Ctrl+Enter 发送</span>
      </div>
      {showMore && (
        <div className="grid md:grid-cols-2 gap-3">
          {MORE_GROUPS.map(g => (
            <div key={g.label} className="bg-white border border-gray-100 rounded-xl p-3">
              <p className="text-[10px] text-gray-300 mb-2 font-medium tracking-wide">{g.label}</p>
              <div className="flex flex-wrap gap-1.5">
                {g.items.map(t => (
                  <button key={t.id} onClick={() => { setActiveTab(t.id); setShowMore(false); }}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all whitespace-nowrap ${
                      activeTab === t.id ? 'bg-xhs text-white shadow-sm' : 'bg-gray-50 text-gray-500 hover:bg-gray-100'
                    }`}>{t.label}</button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-lg text-sm flex items-center justify-between">
          <span>{error}</span>
          {retryRef.current && (
            <button onClick={() => retryRef.current?.fn?.()} className="ml-3 px-3 py-1 bg-red-100 hover:bg-red-200 text-red-700 rounded text-xs font-medium transition-colors flex-shrink-0">重试</button>
          )}
        </div>
      )}

      {inspireOpen && (
        <InspirationFeed compact onSelect={(topic, style) => {
          setActiveTab('note');
          setInitialValues({ type: 'note', input: topic, content: '' });
          setInspireOpen(false);
        }} />
      )}

      {/* Tab content — all mounted, hidden via CSS to preserve input state */}
      <div className={activeTab === 'package' ? '' : 'hidden'}><PackageTab {...sharedProps} /></div>
      <div className={activeTab === 'note' ? '' : 'hidden'}><NoteTab {...sharedProps} /></div>
      <div className={activeTab === 'title' ? '' : 'hidden'}><TitleTab {...sharedProps} /></div>
      <div className={activeTab === 'hashtag' ? '' : 'hidden'}><HashtagTab {...sharedProps} /></div>
      <div className={activeTab === 'expand' ? '' : 'hidden'}><ExpandTab {...sharedProps} /></div>
      <div className={activeTab === 'rewrite' ? '' : 'hidden'}><RewriteTab {...sharedProps} /></div>
      <div className={activeTab === 'clone' ? '' : 'hidden'}><CloneTab {...sharedProps} /></div>
      <div className={activeTab === 'analyze' ? '' : 'hidden'}><AnalyzeTab {...sharedProps} /></div>
      <div className={activeTab === 'competitor' ? '' : 'hidden'}><CompetitorTab {...sharedProps} /></div>
      <div className={activeTab === 'deconstruct' ? '' : 'hidden'}><DeconstructTab {...sharedProps} /></div>
      <div className={activeTab === 'sensitive' ? '' : 'hidden'}><SensitiveTab {...sharedProps} /></div>
      <div className={activeTab === 'cover' ? '' : 'hidden'}><CoverTab {...sharedProps} /></div>
      <div className={activeTab === 'img2note' ? '' : 'hidden'}><ImageToNoteTab {...sharedProps} /></div>
      <div className={activeTab === 'batchunify' ? '' : 'hidden'}><BatchUnifyTab {...sharedProps} /></div>
      <div className={activeTab === 'multi' ? '' : 'hidden'}><MultiTab {...sharedProps} /></div>
      <div className={activeTab === 'videoscript' ? '' : 'hidden'}><VideoScriptTab {...sharedProps} /></div>
      <div className={activeTab === 'commentreply' ? '' : 'hidden'}><CommentReplyTab {...sharedProps} /></div>
    </div>
  );
}

