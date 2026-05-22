import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../App';
import { api } from '../api';
import Onboarding from '../components/Onboarding';
import { Skeleton, StatsSkeleton, TopicSkeleton, ListSkeleton } from '../components/Skeleton';

const STYLES = [
  { id: '推荐', icon: '🌟', label: '好物推荐' },
  { id: '教程', icon: '📖', label: '干货教程' },
  { id: '测评', icon: '📊', label: '真实测评' },
  { id: 'vlog', icon: '🎬', label: '生活分享' },
  { id: '探店', icon: '📍', label: '探店打卡' },
];

const DRAFT_TYPE_LABELS = {
  note: '📝 写笔记', expand: '📄 扩写', rewrite: '🔄 改写',
  analysis: '📊 分析', cover_prompt: '🎨 封面', cover_image: '🎨 封面图',
  sensitive: '🛡️ 审核', title: '💡 标题', hashtags: '🏷️ 标签', multi: '🌐 多平台',
  competitor: '🔍 竞品', clone_rewrite: '🧬 克隆', package: '🚀 一键创作', deconstruct: '🔬 拆解',
};

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [hotTopics, setHotTopics] = useState([]);
  const [hotTopicsUpdated, setHotTopicsUpdated] = useState('');
  const [hotSource, setHotSource] = useState('curated');
  const [hotMsg, setHotMsg] = useState('');
  const [hotRefreshing, setHotRefreshing] = useState(false);
  const [history, setHistory] = useState([]);
  const [drafts, setDrafts] = useState([]);
  const [upcoming, setUpcoming] = useState([]);
  const [stats, setStats] = useState({ total: 0, draftCount: 0, upcomingCount: 0 });
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [activePanel, setActivePanel] = useState(null); // 'history' | 'drafts' | 'favorites'
  const [fullHistory, setFullHistory] = useState(null);
  const [fullDrafts, setFullDrafts] = useState(null);
  const [favorites, setFavorites] = useState(null);
  const [historySearch, setHistorySearch] = useState('');
  const [historyType, setHistoryType] = useState('');
  const [draftSearch, setDraftSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [selectedDrafts, setSelectedDrafts] = useState(new Set());
  const [deleting, setDeleting] = useState(false);
  const [analytics, setAnalytics] = useState(null);
  const [loadError, setLoadError] = useState('');

  // Quick create state
  const [qTopic, setQTopic] = useState('');
  const [qStyle, setQStyle] = useState('推荐');

  const toggleDraftSelect = (id) => {
    setSelectedDrafts(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const selectAllDrafts = (items) => {
    if (selectedDrafts.size === items.length) {
      setSelectedDrafts(new Set());
    } else {
      setSelectedDrafts(new Set(items.map(d => d.id)));
    }
  };

  const batchDeleteDrafts = async (items) => {
    const ids = items ? items.map(d => d.id) : [...selectedDrafts];
    if (ids.length === 0) return;
    if (!confirm(`确定删除选中的 ${ids.length} 个草稿？此操作不可撤销。`)) return;
    setDeleting(true);
    try {
      await api.deleteDrafts(ids);
      setSelectedDrafts(new Set());
      // Refresh both lists
      const d = await api.getDrafts();
      setDrafts(d.items);
      setFullDrafts(prev => prev ? prev.filter(item => !ids.includes(item.id)) : null);
      setStats(s => ({ ...s, draftCount: d.items.length }));
    } catch (err) {
      console.error('Batch delete failed:', err);
    } finally { setDeleting(false); }
  };

  const batchExportDrafts = (items) => {
    const toExport = items || [...selectedDrafts].map(id => {
      const list = fullDrafts || drafts;
      return list.find(d => d.id === id);
    }).filter(Boolean);
    if (toExport.length === 0) return;
    const md = toExport.map(d => {
      return `# ${d.title || '未命名'}\n\n**类型**: ${DRAFT_TYPE_LABELS[d.type] || d.type}\n\n${d.content || ''}\n\n---\n`;
    }).join('\n');
    const blob = new Blob([md], { type: 'text/markdown' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `草稿批量导出_${new Date().toISOString().slice(0,10)}.md`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  useEffect(() => {
    let cancelled = false;
    Promise.allSettled([
      api.getHotTopics().then(d => { if (!cancelled) { setHotTopics(d.topics); setHotTopicsUpdated(d.updatedAt); setHotSource(d.source || 'curated'); } }),
      api.getHistory({ limit: 6 }).then(d => {
        if (!cancelled) { setHistory(d.items); setStats(s => ({ ...s, total: d.total })); }
      }),
      api.getHistory({ limit: 200 }).then(d => {
        if (!cancelled && d.items?.length) {
          const now = new Date();
          const weekStart = new Date(now); weekStart.setDate(now.getDate() - now.getDay() + 1); weekStart.setHours(0,0,0,0);
          const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
          const weekDays = Array(7).fill(0);
          const typeCount = {};
          let monthCount = 0, weekCount = 0, totalWords = 0;
          const activeDaysSet = new Set();

          for (const item of d.items) {
            const d = new Date(item.created_at);
            const dayStr = d.toISOString().slice(0, 10);
            // Type distribution
            const label = DRAFT_TYPE_LABELS[item.type] || item.type || '其他';
            typeCount[label] = (typeCount[label] || 0) + 1;
            // Word count
            totalWords += (item.content || '').length;
            // This month
            if (d >= monthStart) {
              monthCount++;
              activeDaysSet.add(dayStr);
              // This week
              if (d >= weekStart) {
                weekCount++;
                const dayIdx = (d.getDay() + 6) % 7; // Mon=0
                weekDays[dayIdx]++;
              }
            }
          }
          setAnalytics({
            weekCount, monthCount, weekDays,
            activeDays: activeDaysSet.size,
            totalWords,
            typeCount: Object.entries(typeCount).sort((a, b) => b[1] - a[1]).slice(0, 6),
          });
        }
      }),
      api.getDrafts().then(d => {
        if (!cancelled) { setDrafts(d.items); setStats(s => ({ ...s, draftCount: d.items.length })); }
      }),
      api.getUpcoming().then(d => {
        if (!cancelled) { setUpcoming(d.items); setStats(s => ({ ...s, upcomingCount: d.items.length })); }
      }),
    ]).then(results => {
      if (!cancelled && results.every(r => r.status === 'rejected')) setLoadError('数据加载失败，请刷新重试');
    }).finally(() => { if (!cancelled) setLoading(false); });
    if (!localStorage.getItem('onboarding_done')) {
      setShowOnboarding(true);
    }
    return () => { cancelled = true; };
  }, []);

  // Escape closes panels
  useEffect(() => {
    const handler = (e) => {
      if (e.key === 'Escape' && activePanel) {
        setActivePanel(null);
        setSelectedDrafts(new Set());
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [activePanel]);

  const dismissOnboarding = (permanent) => {
    setShowOnboarding(false);
    if (permanent) localStorage.setItem('onboarding_done', '1');
  };

  const handleCreate = () => {
    if (!qTopic.trim()) return;
    navigate(`/editor?topic=${encodeURIComponent(qTopic.trim())}&style=${qStyle}`);
  };

  return (
    <div className="space-y-6">
      {loadError && (
        <div className="bg-red-50 text-red-600 text-sm px-4 py-3 rounded-xl flex items-center justify-between">
          <span>⚠️ {loadError}</span>
          <button onClick={() => window.location.reload()} className="text-red-400 hover:text-red-600 text-xs font-medium">刷新</button>
        </div>
      )}

      {/* Email verification banner */}
      {user && !user.isGuest && !user.emailVerified && (
        <div className="bg-amber-50 text-amber-700 text-sm px-4 py-3 rounded-xl flex items-center justify-between">
          <span>📧 邮箱未验证，请检查收件箱（或垃圾邮件）</span>
          <button
            onClick={async () => {
              try {
                await api.resendVerification();
                alert('验证邮件已重新发送');
              } catch (e) {
                alert(e.message || '发送失败');
              }
            }}
            className="text-amber-600 hover:text-amber-800 text-xs font-medium underline"
          >重新发送</button>
        </div>
      )}

      {/* Email verified confirmation */}
      {new URLSearchParams(window.location.search).has('verified') && (
        <div className="bg-green-50 text-green-600 text-sm px-4 py-3 rounded-xl">
          ✅ 邮箱验证成功！你的账号已激活
        </div>
      )}

      {showOnboarding && <Onboarding onDismiss={dismissOnboarding} />}

      {/* Hero creation area */}
      <div className="bg-gradient-to-br from-xhs to-red-400 rounded-2xl p-4 md:p-8 text-white">
        <div className="max-w-2xl mx-auto text-center">
          <h2 className="text-xl md:text-3xl font-bold mb-1 md:mb-2">AI 小红书创作助手</h2>
          <p className="text-red-100 text-xs md:text-base mb-4 md:mb-6">
            输入想法，一键生成标题·正文·标签·封面
          </p>

          {/* Topic input */}
          <div className="bg-white rounded-xl p-1.5 flex flex-col md:flex-row gap-1.5 shadow-lg">
            <input
              className="flex-1 px-4 py-2.5 text-gray-800 text-sm rounded-lg outline-none"
              placeholder="写下你想创作的主题，例如：冬季保湿面霜推荐..."
              value={qTopic}
              onChange={e => setQTopic(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') handleCreate(); }}
            />
            <button
              onClick={handleCreate}
              disabled={!qTopic.trim()}
              className="bg-xhs hover:bg-red-600 text-white px-6 py-2.5 rounded-lg text-sm font-bold transition-colors disabled:opacity-50"
            >
              🚀 开始创作
            </button>
          </div>

          {/* Style selector */}
          <div className="flex flex-wrap justify-center gap-1.5 mt-4">
            {STYLES.map(s => (
              <button
                key={s.id}
                onClick={() => setQStyle(s.id)}
                className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                  qStyle === s.id ? 'bg-white text-xhs' : 'bg-white/20 text-white hover:bg-white/30'
                }`}
              >
                {s.icon} {s.label}
              </button>
            ))}
          </div>

          {/* Credits */}
          <p className="text-red-200 text-xs mt-3">
            {user?.plan !== 'free' ? '✨ 会员无限创作' : `今日剩余 ${user?.credits ?? 0} 次`}
          </p>
        </div>
      </div>

      {/* Stats row */}
      {loading ? <StatsSkeleton /> : (
      <div className="grid grid-cols-3 md:grid-cols-4 gap-2">
        <button
          onClick={async () => {
            if (activePanel === 'history') { setActivePanel(null); return; }
            setActivePanel('history');
            const d = await api.getHistory({ limit: 50 });
            setFullHistory(d.items);
          }}
          className={`bg-white rounded-xl p-2.5 md:p-3 border transition-colors text-center ${activePanel === 'history' ? 'border-xhs shadow-sm' : 'border-gray-200 hover:border-xhs/30'}`}
        >
          <div className="text-base md:text-lg">✍️</div>
          <div className="text-base md:text-lg font-bold">{stats.total || 0}</div>
          <div className="flex items-center justify-center gap-1">
            <span className="text-[10px] md:text-xs text-gray-400">累计创作</span>
            <svg className={`w-3 h-3 text-gray-300 transition-transform ${activePanel === 'history' ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
          </div>
        </button>
        <button
          onClick={async () => {
            if (activePanel === 'drafts') { setActivePanel(null); return; }
            setActivePanel('drafts');
            const d = await api.getDrafts();
            setFullDrafts(d.items);
          }}
          className={`bg-white rounded-xl p-2.5 md:p-3 border transition-colors text-center ${activePanel === 'drafts' ? 'border-xhs shadow-sm' : 'border-gray-200 hover:border-xhs/30'}`}
        >
          <div className="text-base md:text-lg">📄</div>
          <div className="text-base md:text-lg font-bold">{stats.draftCount}</div>
          <div className="flex items-center justify-center gap-1">
            <span className="text-[10px] md:text-xs text-gray-400">草稿箱</span>
            <svg className={`w-3 h-3 text-gray-300 transition-transform ${activePanel === 'drafts' ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
          </div>
        </button>
        <button onClick={() => navigate('/calendar')} className="bg-white rounded-xl p-2.5 md:p-3 border border-gray-200 hover:border-xhs/30 transition-colors text-center">
          <div className="text-base md:text-lg">📅</div>
          <div className="text-base md:text-lg font-bold">{stats.upcomingCount}</div>
          <div className="text-[10px] md:text-xs text-gray-400">待发布</div>
        </button>
        <button onClick={async () => {
            if (activePanel === 'favorites') { setActivePanel(null); return; }
            setActivePanel('favorites');
            const d = await api.getFavorites();
            setFavorites(d.items);
          }}
          className={`bg-white rounded-xl p-2.5 md:p-3 border transition-colors text-center hidden md:block ${activePanel === 'favorites' ? 'border-xhs shadow-sm' : 'border-gray-200 hover:border-xhs/30'}`}>
          <div className="text-base md:text-lg">⭐</div>
          <div className="text-sm font-bold text-xhs">收藏</div>
          <div className="text-[10px] md:text-xs text-gray-400">精华内容</div>
        </button>
        <button onClick={() => navigate('/pricing')} className="bg-white rounded-xl p-2.5 md:p-3 border border-gray-200 hover:border-xhs/30 transition-colors text-center hidden md:block">
          <div className="text-base md:text-lg">{user?.plan !== 'free' ? '⭐' : '💎'}</div>
          <div className="text-sm font-bold text-xhs">{user?.plan !== 'free' ? '会员' : '升级'}</div>
          <div className="text-[10px] md:text-xs text-gray-400">{user?.plan !== 'free' ? '无限次' : '解锁更多'}</div>
        </button>
      </div>
      )}

      {/* Analytics dashboard */}
      {analytics && analytics.monthCount > 0 ? (
        <div className="card">
          <h3 className="font-semibold text-sm mb-4">📊 创作分析</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
            <div className="bg-gradient-to-br from-xhs/5 to-xhs/10 rounded-xl p-3 text-center">
              <div className="text-xl font-bold text-xhs">{analytics.monthCount}</div>
              <div className="text-[10px] md:text-xs text-gray-400">本月创作</div>
            </div>
            <div className="bg-gradient-to-br from-blue-50 to-blue-100 rounded-xl p-3 text-center">
              <div className="text-xl font-bold text-blue-600">{analytics.weekCount}</div>
              <div className="text-[10px] md:text-xs text-gray-400">本周创作</div>
            </div>
            <div className="bg-gradient-to-br from-amber-50 to-amber-100 rounded-xl p-3 text-center">
              <div className="text-xl font-bold text-amber-600">{analytics.activeDays}</div>
              <div className="text-[10px] md:text-xs text-gray-400">活跃天数</div>
            </div>
            <div className="bg-gradient-to-br from-green-50 to-green-100 rounded-xl p-3 text-center">
              <div className="text-xl font-bold text-green-600">{analytics.totalWords > 1000 ? `${(analytics.totalWords / 1000).toFixed(1)}k` : analytics.totalWords}</div>
              <div className="text-[10px] md:text-xs text-gray-400">总字数</div>
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-5">
            {/* Weekly trend — CSS bar chart */}
            <div>
              <h4 className="text-xs font-medium text-gray-500 mb-2">本周每日创作趋势</h4>
              <div className="flex items-end gap-1 md:gap-2 h-24">
                {['一','二','三','四','五','六','日'].map((label, i) => {
                  const maxVal = Math.max(...analytics.weekDays, 1);
                  const h = Math.max(4, (analytics.weekDays[i] / maxVal) * 100);
                  return (
                    <div key={i} className="flex-1 flex flex-col items-center gap-1">
                      <span className="text-[10px] text-gray-500">{analytics.weekDays[i] || 0}</span>
                      <div className="w-full bg-xhs/20 rounded-t" style={{ height: `${h}%` }}>
                        <div className="w-full bg-xhs rounded-t h-full transition-all" />
                      </div>
                      <span className="text-[10px] text-gray-400">{label}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Type distribution — progress bars */}
            <div>
              <h4 className="text-xs font-medium text-gray-500 mb-2">创作类型分布</h4>
              <div className="space-y-1.5">
                {analytics.typeCount.map(([type, count]) => {
                  const pct = Math.round((count / analytics.monthCount) * 100);
                  return (
                    <div key={type} className="flex items-center gap-2">
                      <span className="text-[10px] text-gray-500 w-14 truncate flex-shrink-0">{type}</span>
                      <div className="flex-1 h-4 bg-gray-100 rounded-full overflow-hidden">
                        <div className="h-full bg-gradient-to-r from-xhs/60 to-xhs rounded-full transition-all" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="text-[10px] text-gray-400 w-8 text-right flex-shrink-0">{pct}%</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      ) : analytics ? (
        <div className="card text-center py-10">
          <p className="text-3xl mb-3">🚀</p>
          <p className="text-sm font-medium text-gray-600 mb-1">开始你的第一条创作吧</p>
          <p className="text-xs text-gray-400 mb-4">创作后这里将显示创作分析和数据统计</p>
          <button onClick={() => navigate('/editor')} className="btn-primary text-sm">去创作</button>
        </div>
      ) : null}

      {/* Expanded panels */}
      {activePanel === 'favorites' && favorites && (
        <div className="card">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold text-sm">⭐ 我的收藏 ({favorites.length})</h3>
            <button onClick={() => setActivePanel(null)} className="text-xs text-gray-400">收起</button>
          </div>
          {favorites.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-6">还没有收藏内容，在生成结果中点击 ☆ 收藏</p>
          ) : (
            <div className="grid gap-2 md:grid-cols-2">
              {favorites.map(fav => (
                <div key={fav.id} className="p-3 bg-gray-50 rounded-lg border border-gray-100">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs bg-white px-1.5 py-0.5 rounded border">{DRAFT_TYPE_LABELS[fav.type] || fav.type}</span>
                    <button onClick={() => api.deleteFavorite(fav.id).then(() => setFavorites(favorites.filter(f => f.id !== fav.id)))}
                      className="text-xs text-gray-300 hover:text-red-400">删除</button>
                  </div>
                  <p className="text-sm font-medium truncate">{fav.title || '未命名'}</p>
                  <p className="text-xs text-gray-400 truncate mt-0.5">{(fav.content || '').substring(0, 80)}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      {activePanel === 'drafts' && fullDrafts && (
        <div className="card">
          <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
            <h3 className="font-semibold text-sm">📄 全部草稿 ({fullDrafts.length})</h3>
            <div className="flex items-center gap-2">
              {fullDrafts.length > 0 && (
                <>
                  <button onClick={() => selectAllDrafts(fullDrafts)} className="text-xs text-gray-400 hover:text-xhs">
                    {selectedDrafts.size > 0 && selectedDrafts.size < fullDrafts.length ? `已选${selectedDrafts.size}/${fullDrafts.length}` : selectedDrafts.size === fullDrafts.length ? '取消全选' : '全选'}
                  </button>
                  {selectedDrafts.size > 0 && (
                    <>
                      <button onClick={() => batchExportDrafts()} className="text-xs text-gray-400 hover:text-xhs">
                        📄 导出({selectedDrafts.size})
                      </button>
                      <button onClick={() => batchDeleteDrafts()} disabled={deleting}
                        className="text-xs text-red-400 hover:text-red-600">
                        {deleting ? '删除中...' : `🗑 删除(${selectedDrafts.size})`}
                      </button>
                    </>
                  )}
                </>
              )}
              <button onClick={() => { setActivePanel(null); setSelectedDrafts(new Set()); }} className="text-xs text-gray-400">收起</button>
            </div>
            {fullDrafts.length > 5 && (
              <input className="input-field text-xs py-1.5" value={draftSearch}
                onChange={e => setDraftSearch(e.target.value)}
                placeholder="搜索草稿..." />
            )}
          </div>
          {fullDrafts.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-6">暂无草稿</p>
          ) : (
            <div className="grid gap-2 md:grid-cols-2">
              {fullDrafts.filter(d => !draftSearch || (d.title || '').includes(draftSearch) || (d.content || '').includes(draftSearch)).map(draft => (
                <div
                  key={draft.id}
                  className={`text-left p-3 rounded-lg border transition-all flex items-start gap-2 ${
                    selectedDrafts.has(draft.id) ? 'bg-xhs/5 border-xhs/30' : 'bg-gray-50 border-gray-100 hover:border-xhs/20'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={selectedDrafts.has(draft.id)}
                    onChange={() => toggleDraftSelect(draft.id)}
                    className="mt-0.5 w-4 h-4 text-xhs rounded flex-shrink-0"
                    onClick={e => e.stopPropagation()}
                  />
                  <button
                    onClick={() => navigate(`/editor?draft=${draft.id}&type=${draft.type}`)}
                    className="flex-1 min-w-0 text-left"
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs bg-white px-1.5 py-0.5 rounded border">{DRAFT_TYPE_LABELS[draft.type] || draft.type}</span>
                    </div>
                    <p className="text-sm font-medium truncate">{draft.title || '未命名'}</p>
                    <p className="text-xs text-gray-400 truncate mt-0.5">{(draft.content || '').substring(0, 60)}</p>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activePanel === 'history' && fullHistory && (
        <div className="card">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold text-sm">✍️ 创作历史 ({fullHistory.length})</h3>
            <button onClick={() => setActivePanel(null)} className="text-xs text-gray-400">收起</button>
          </div>
          <div className="flex gap-1.5 mb-3 flex-wrap">
            <input className="input-field flex-1 text-xs py-1.5 min-w-[120px]" value={historySearch}
              onChange={e => setHistorySearch(e.target.value)}
              placeholder="搜索标题或内容..."
              onKeyDown={e => { if (e.key === 'Enter') api.getHistory({ search: historySearch, type: historyType, limit: 50 }).then(d => setFullHistory(d.items)); }} />
            <select className="input-field text-xs py-1.5 w-24 md:w-32" value={historyType}
              onChange={e => { setHistoryType(e.target.value); api.getHistory({ search: historySearch, type: e.target.value, limit: 50 }).then(d => setFullHistory(d.items)); }}>
              <option value="">全部类型</option>
              <option value="note">写笔记</option>
              <option value="title">标题优化</option>
              <option value="hashtags">标签</option>
              <option value="expand">扩写</option>
              <option value="rewrite">改写</option>
              <option value="analysis">分析</option>
              <option value="cover_prompt">封面</option>
              <option value="video_script">视频脚本</option>
            </select>
            <button onClick={() => api.getHistory({ search: historySearch, type: historyType, limit: 50 }).then(d => setFullHistory(d.items))}
              className="text-xs bg-gray-100 hover:bg-gray-200 px-3 py-1.5 rounded-lg">搜索</button>
          </div>
          {fullHistory.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-6">{historySearch ? '没有匹配结果' : '还没有创作记录'}</p>
          ) : (
            <div className="grid gap-2 md:grid-cols-2">
              {fullHistory.map(item => (
                <button
                  key={item.id}
                  onClick={() => navigate(`/editor?reuse=${item.id}&type=${item.type}`)}
                  className="text-left p-3 bg-gray-50 rounded-lg hover:bg-xhs/5 border border-gray-100 hover:border-xhs/20 transition-all"
                >
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs bg-white px-1.5 py-0.5 rounded border">{DRAFT_TYPE_LABELS[item.type] || item.type}</span>
                    <span className="text-xs text-gray-400">{item.created_at?.substring(0, 10)}</span>
                  </div>
                  <p className="text-sm truncate">{(item.input || '').substring(0, 60) || '创作记录'}</p>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="grid md:grid-cols-2 gap-5">
        {/* Hot topics */}
        <div className="card">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold text-sm">🔥 {hotSource === 'curated' ? '热门话题' : '实时热榜'}</h3>
            <div className="flex items-center gap-2">
              {hotTopicsUpdated && <span className="text-[10px] text-gray-300">{new Date(hotTopicsUpdated).toLocaleString('zh-CN', { month:'numeric', day:'numeric', hour:'2-digit', minute:'2-digit' })}更新</span>}
              <button
                disabled={hotRefreshing}
                onClick={async () => {
                  setHotRefreshing(true);
                  try {
                    const d = await api.refreshHotTopics();
                    if (d.topics?.length) { setHotTopics(d.topics); setHotTopicsUpdated(new Date().toISOString()); setHotSource(d.source || 'curated'); }
                    else if (d.message) { setHotMsg(d.message); setTimeout(() => setHotMsg(''), 3000); }
                  } catch (err) { setHotMsg('刷新失败，请稍后重试'); setTimeout(() => setHotMsg(''), 3000); }
                  finally { setHotRefreshing(false); }
                }}
                className="text-xs text-gray-400 hover:text-xhs disabled:text-gray-300"
              >{hotRefreshing ? '刷新中...' : '刷新'}</button>
              {hotMsg && <span className="text-xs text-gray-400">{hotMsg}</span>}
            </div>
          </div>
          {loading ? <TopicSkeleton /> : hotTopics.length === 0 ? (
            <div className="flex items-center justify-center py-8 text-sm text-gray-400">暂无热门话题</div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {hotTopics.slice(0, 12).map((topic, i) => (
                <button
                  key={topic.id || i}
                  onClick={() => navigate(`/editor?topic=${encodeURIComponent(topic.keyword)}`)}
                  className="px-3 py-1.5 bg-gray-50 hover:bg-xhs/5 hover:text-xhs border border-gray-100 rounded-full text-xs text-gray-600 transition-all"
                >
                  {topic.keyword}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Quick tools */}
        <div className="card">
          <h3 className="font-semibold text-sm mb-3">⚡ 快捷工具</h3>
          <div className="grid grid-cols-3 gap-2">
            {[
              { to: '/editor?style=推荐', icon: '🌟', label: '好物推荐' },
              { to: '/persona', icon: '🎭', label: '品牌人设' },
              { to: '/editor', icon: '🧬', label: '克隆改写', tab: 'clone' },
              { to: '/editor', icon: '🔬', label: '爆款拆解', tab: 'deconstruct' },
              { to: '/editor', icon: '📷', label: '图转笔记', tab: 'img2note' },
              { to: '/calendar', icon: '📅', label: '发布日历' },
            ].map(item => (
              <button
                key={item.label}
                onClick={() => navigate(item.to + (item.tab ? `?tab=${item.tab}` : ''))}
                className="p-3 rounded-xl bg-gray-50 hover:bg-xhs/5 border border-gray-100 hover:border-xhs/20 transition-all text-center"
              >
                <div className="text-lg mb-0.5">{item.icon}</div>
                <div className="text-xs text-gray-600">{item.label}</div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Drafts & Upcoming */}
      <div className="grid md:grid-cols-2 gap-5">
        <div className="card">
          <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
            <h3 className="font-semibold text-sm">📄 最近草稿</h3>
            <div className="flex items-center gap-2">
              {drafts.length > 0 && selectedDrafts.size > 0 && (
                <>
                  <button onClick={() => batchExportDrafts(drafts.filter(d => selectedDrafts.has(d.id)))} className="text-xs text-gray-400 hover:text-xhs">
                    导出({selectedDrafts.size})
                  </button>
                  <button onClick={() => batchDeleteDrafts(drafts.filter(d => selectedDrafts.has(d.id)))} disabled={deleting}
                    className="text-xs text-red-400 hover:text-red-600">
                    {deleting ? '删除中...' : `删除(${selectedDrafts.size})`}
                  </button>
                </>
              )}
              {drafts.length > 0 && <Link to="/editor" className="text-xs text-xhs">查看全部</Link>}
            </div>
          </div>
          {loading ? <ListSkeleton rows={3} /> : drafts.length === 0 ? (
            <div className="text-center py-6 text-gray-400 text-sm">
              <div className="text-2xl mb-1">📝</div>
              还没有草稿，开始创作你的第一篇笔记吧
            </div>
          ) : (
            <div className="space-y-1.5">
              {drafts.slice(0, 5).map(draft => (
                <div
                  key={draft.id}
                  className={`w-full text-left p-2.5 rounded-lg flex items-center gap-2 group ${
                    selectedDrafts.has(draft.id) ? 'bg-xhs/5' : 'hover:bg-gray-50'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={selectedDrafts.has(draft.id)}
                    onChange={() => toggleDraftSelect(draft.id)}
                    className="w-3.5 h-3.5 text-xhs rounded flex-shrink-0 opacity-50 group-hover:opacity-100"
                  />
                  <button
                    onClick={() => navigate(`/editor?draft=${draft.id}&type=${draft.type}`)}
                    className="flex-1 flex items-center gap-2 min-w-0 text-left"
                  >
                    <span className="text-xs bg-gray-100 px-1.5 py-0.5 rounded flex-shrink-0">{DRAFT_TYPE_LABELS[draft.type] || draft.type}</span>
                    <span className="text-sm truncate">{draft.title || '未命名'}</span>
                  </button>
                  <span className="text-xs text-gray-400 opacity-0 group-hover:opacity-100 flex-shrink-0">编辑 →</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold text-sm">📅 即将发布</h3>
            {upcoming.length > 0 && <Link to="/calendar" className="text-xs text-xhs">查看日历</Link>}
          </div>
          {loading ? <ListSkeleton rows={3} /> : upcoming.length === 0 ? (
            <div className="text-center py-6 text-gray-400 text-sm">
              <div className="text-2xl mb-1">🗓️</div>
              还没有排期，去日历页面规划发布时间
            </div>
          ) : (
            <div className="space-y-1.5">
              {upcoming.slice(0, 5).map(s => (
                <div key={s.id} className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-gray-50">
                  <span className="text-xs text-xhs font-medium w-24 flex-shrink-0">{s.scheduled_date}</span>
                  <span className="text-sm flex-1 truncate">{s.title}</span>
                  <span className="text-xs text-gray-400">{s.scheduled_time || '09:00'}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
