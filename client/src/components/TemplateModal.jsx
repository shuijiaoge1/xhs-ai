import React, { useState, useEffect } from 'react';
import { api } from '../api';
import TEMPLATES, { CATEGORIES } from '../data/templates';

export default function TemplateModal({ onClose, onSelect }) {
  const [activeCat, setActiveCat] = useState('全部');
  const [expanded, setExpanded] = useState(null);
  const [mode, setMode] = useState('preset'); // 'preset' | 'mine' | 'create'
  const [userTemplates, setUserTemplates] = useState([]);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ name: '', content: '', category: '自定义' });
  const [editId, setEditId] = useState(null);

  const loadUserTemplates = () => {
    setLoading(true);
    api.getTemplates().then(d => setUserTemplates(d.items)).catch(() => {}).finally(() => setLoading(false));
  };

  useEffect(() => { if (mode === 'mine') loadUserTemplates(); }, [mode]);

  const presetFiltered = activeCat === '全部' ? TEMPLATES : TEMPLATES.filter(t => t.category === activeCat);

  const handleSaveTemplate = async () => {
    if (!form.name.trim() || !form.content.trim()) return;
    try {
      if (editId) {
        await api.updateTemplate(editId, form);
      } else {
        await api.createTemplate(form);
      }
      setForm({ name: '', content: '', category: '自定义' });
      setEditId(null);
      setMode('mine');
      loadUserTemplates();
    } catch {}
  };

  const handleDelete = async (id) => {
    if (!confirm('确定删除这个模板？')) return;
    await api.deleteTemplate(id);
    loadUserTemplates();
  };

  const handleEdit = (t) => {
    setEditId(t.id);
    setForm({ name: t.name, content: t.content, category: t.category });
    setMode('create');
  };

  const close = () => { onClose(); };
  const cancelCreate = () => {
    setMode(editId ? 'mine' : 'preset');
    setForm({ name: '', content: '', category: '自定义' });
    setEditId(null);
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={close}>
      <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[85vh] overflow-hidden mx-4 flex flex-col" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-center justify-between px-4 md:px-6 py-3 md:py-4 border-b">
          <div>
            <h3 className="font-bold text-base md:text-lg">模板库</h3>
            <p className="text-xs text-gray-400 mt-0.5 hidden md:block">选择模板快速开始，或创建你自己的模板</p>
          </div>
          <button onClick={close} className="text-gray-300 hover:text-gray-500">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>

        {/* Mode tabs */}
        <div className="flex gap-1.5 px-4 md:px-6 py-2 border-b flex-shrink-0 overflow-x-auto">
          <button onClick={() => { setMode('preset'); setEditId(null); }}
            className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${mode === 'preset' ? 'bg-xhs text-white' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}>
            📋 预设模板</button>
          <button onClick={() => { setMode('mine'); setEditId(null); }}
            className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${mode === 'mine' ? 'bg-xhs text-white' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}>
            💾 我的模板</button>
          <button onClick={() => { setMode('create'); setEditId(null); setForm({ name: '', content: '', category: '自定义' }); }}
            className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${mode === 'create' ? 'bg-xhs text-white' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}>
            ＋ 新建模板</button>
        </div>

        {/* Preset templates */}
        {mode === 'preset' && (
          <>
            <div className="flex gap-1.5 px-4 md:px-6 py-2 md:py-3 border-b overflow-x-auto flex-shrink-0">
              <button onClick={() => setActiveCat('全部')}
                className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${activeCat === '全部' ? 'bg-xhs text-white' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}>
                全部模板</button>
              {CATEGORIES.map(cat => (
                <button key={cat} onClick={() => setActiveCat(cat)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${activeCat === cat ? 'bg-xhs text-white' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}>
                  {cat}</button>
              ))}
            </div>
            <div className="flex-1 overflow-y-auto px-4 md:px-6 py-3 md:py-4 space-y-3">
              {presetFiltered.map(t => (
                <div key={t.id}
                  className={`border rounded-xl transition-all cursor-pointer ${expanded === t.id ? 'border-xhs bg-xhs/5 shadow-sm' : 'border-gray-200 hover:border-gray-300 hover:shadow-sm'}`}
                  onClick={() => setExpanded(expanded === t.id ? null : t.id)}>
                  <div className="flex items-center justify-between px-4 py-3">
                    <div className="flex items-center gap-3">
                      <span className="text-xs bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full">{t.category}</span>
                      <span className="font-medium text-sm">{t.name}</span>
                    </div>
                    <svg className={`w-4 h-4 text-gray-300 transition-transform ${expanded === t.id ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
                  </div>
                  {expanded === t.id && (
                    <div className="px-4 pb-4 space-y-3 border-t pt-3">
                      <div>
                        <p className="text-xs text-gray-400 mb-1">推荐标题</p>
                        <p className="text-sm text-gray-700 bg-white rounded-lg p-2 border">{t.titleHint}</p>
                      </div>
                      <div>
                        <p className="text-xs text-gray-400 mb-1">内容结构</p>
                        <pre className="text-xs text-gray-600 bg-white rounded-lg p-3 border whitespace-pre-wrap font-sans leading-relaxed">{t.structure}</pre>
                      </div>
                      <div className="flex items-center justify-between pt-1">
                        <span className="text-xs text-gray-400">{t.example}</span>
                        <button onClick={(e) => { e.stopPropagation(); onSelect(t); }}
                          className="btn-primary text-sm px-4 py-1.5">使用此模板</button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </>
        )}

        {/* User templates */}
        {mode === 'mine' && (
          <div className="flex-1 overflow-y-auto px-4 md:px-6 py-3 md:py-4 space-y-3">
            {loading ? (
              <p className="text-gray-400 text-sm text-center py-12">加载中...</p>
            ) : userTemplates.length === 0 ? (
              <div className="text-center py-12 text-gray-400 text-sm">
                <p className="mb-2">还没有自定义模板</p>
                <button onClick={() => { setMode('create'); setForm({ name: '', content: '', category: '自定义' }); }}
                  className="text-xhs font-medium text-sm hover:underline">＋ 创建第一个模板</button>
              </div>
            ) : (
              userTemplates.map(t => (
                <div key={t.id} className="border border-gray-200 rounded-xl p-4 hover:border-xhs/30 transition-colors">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full">{t.category}</span>
                      <span className="font-medium text-sm">{t.name}</span>
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => handleEdit(t)} className="text-xs text-gray-400 hover:text-xhs">编辑</button>
                      <button onClick={() => handleDelete(t.id)} className="text-xs text-gray-300 hover:text-red-400">删除</button>
                    </div>
                  </div>
                  <pre className="text-xs text-gray-600 whitespace-pre-wrap font-sans leading-relaxed max-h-24 overflow-hidden">{t.content}</pre>
                  <div className="mt-3 text-right">
                    <button onClick={() => onSelect({ titleHint: t.name, structure: t.content })}
                      className="btn-primary text-sm px-3 py-1">使用此模板</button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Create / Edit form */}
        {mode === 'create' && (
          <div className="flex-1 overflow-y-auto px-4 md:px-6 py-3 md:py-4 space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">模板名称 *</label>
              <input className="input-field" value={form.name}
                onChange={e => setForm({ ...form, name: e.target.value })}
                placeholder="例如：我的护肤测评模板" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">分类</label>
              <input className="input-field" value={form.category}
                onChange={e => setForm({ ...form, category: e.target.value })}
                placeholder="例如：美妆护肤、穿搭时尚" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">模板内容 *</label>
              <p className="text-xs text-gray-400 mb-1">用【】标注结构部分，AI 会按此结构生成内容</p>
              <textarea className="input-field h-48 resize-none font-mono text-sm"
                value={form.content}
                onChange={e => setForm({ ...form, content: e.target.value })}
                placeholder={`【开头】说出用户的痛点或好奇心\n【产品介绍】自然引出你要推荐的好物\n【使用体验】2-3个关键优点\n【对比】与其他产品的区别\n【总结】适合什么人群\n【互动引导】引导评论互动`} />
            </div>
            <div className="flex gap-2">
              <button onClick={handleSaveTemplate} disabled={!form.name.trim() || !form.content.trim()}
                className="btn-primary flex-1">{editId ? '保存修改' : '创建模板'}</button>
              <button onClick={cancelCreate}
                className="bg-gray-100 text-gray-600 px-4 py-2 rounded-lg text-sm">取消</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
