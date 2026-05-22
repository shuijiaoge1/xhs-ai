import React, { useState, useEffect } from 'react';
import { useAuth } from '../App';
import { api } from '../api';

const TONES = ['亲切自然', '专业权威', '幽默活泼', '温暖治愈', '干练简洁', '文艺清新'];

export default function Persona() {
  const { user } = useAuth();
  const [personas, setPersonas] = useState([]);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', description: '', tone: '亲切自然', keywords: '' });
  const [msg, setMsg] = useState('');

  // Style learning
  const [learnTarget, setLearnTarget] = useState(null);
  const [learnSamples, setLearnSamples] = useState('');
  const [learnLoading, setLearnLoading] = useState(false);
  const [learnResult, setLearnResult] = useState('');

  const load = () => {
    api.getPersonas().then(d => setPersonas(d.items)).catch(err => console.error('getPersonas failed:', err));
  };

  useEffect(() => { load(); }, []);

  const resetForm = () => {
    setForm({ name: '', description: '', tone: '亲切自然', keywords: '' });
    setEditing(null);
  };

  const handleSave = async () => {
    if (!form.name.trim()) return setMsg('请输入人设名称');
    try {
      if (editing) {
        await api.updatePersona(editing, form);
      } else {
        await api.createPersona(form);
      }
      setMsg('');
      resetForm();
      load();
    } catch (err) {
      setMsg(err.message || '保存失败');
    }
  };

  const handleEdit = (p) => {
    setEditing(p.id);
    setForm({ name: p.name, description: p.description, tone: p.tone, keywords: p.keywords });
  };

  const handleDelete = async (id) => {
    if (!confirm('确定删除这个人设？')) return;
    await api.deletePersona(id);
    load();
  };

  const handleActivate = async (id) => {
    await api.activatePersona(id);
    load();
  };

  const handleLearnStyle = async () => {
    if (!learnSamples.trim()) return setMsg('请粘贴至少一篇你的过往作品');
    setLearnLoading(true);
    setMsg('');
    setLearnResult('');
    try {
      const d = await api.learnStyle(learnTarget, { samples: learnSamples });
      setLearnResult(d.profile);
      setLearnSamples('');
      load();
    } catch (err) {
      setMsg(err.message || '风格学习失败');
    } finally {
      setLearnLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h2 className="text-xl font-bold mb-1">品牌/人设记忆</h2>
        <p className="text-sm text-gray-500">设置你的人设后，所有 AI 生成内容都会自动融入你的品牌风格</p>
      </div>

      {msg && (
        <div className="bg-red-50 text-red-600 px-4 py-3 rounded-lg text-sm">{msg}</div>
      )}

      {/* Form */}
      <div className="card space-y-4">
        <h3 className="font-semibold">{editing ? '编辑人设' : '创建新人设'}</h3>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">人设名称 *</label>
          <input className="input-field" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })}
            placeholder="例如：美妆博主Lisa、科技数码控" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">账号定位</label>
          <textarea className="input-field h-20 resize-none" value={form.description}
            onChange={e => setForm({ ...form, description: e.target.value })}
            placeholder="例如：专注平价美妆测评的95后女生，粉丝以大学生和职场新人为主，分享真实使用体验" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">语气风格</label>
          <div className="flex flex-wrap gap-2">
            {TONES.map(t => (
              <button key={t} onClick={() => setForm({ ...form, tone: t })}
                className={`px-3 py-1.5 rounded-full text-sm transition-colors ${form.tone === t ? 'bg-xhs text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>
                {t}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">常用关键词</label>
          <input className="input-field" value={form.keywords} onChange={e => setForm({ ...form, keywords: e.target.value })}
            placeholder="例如：性价比、学生党、真实测评、平价替代（用逗号分隔）" />
        </div>
        <div className="flex gap-2">
          <button onClick={handleSave} className="btn-primary">{editing ? '保存修改' : '创建人设'}</button>
          {editing && <button onClick={resetForm} className="bg-gray-100 text-gray-600 px-4 py-2 rounded-lg text-sm">取消</button>}
        </div>
      </div>

      {/* Style Learning Panel */}
      {learnTarget && (
        <div className="card space-y-4 border-xhs/30 bg-xhs/5">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold">🎓 风格学习 — {personas.find(p => p.id === learnTarget)?.name}</h3>
            <button onClick={() => { setLearnTarget(null); setLearnSamples(''); setLearnResult(''); }}
              className="text-gray-400 hover:text-gray-600 text-sm">关闭</button>
          </div>
          <p className="text-sm text-gray-500">
            粘贴3-5篇你自己写的作品（每篇用 --- 分隔），AI 会提取你的写作风格特征，之后生成内容时自动模仿你的个人风格
          </p>
          <textarea
            className="input-field h-40 resize-none"
            value={learnSamples}
            onChange={e => setLearnSamples(e.target.value)}
            placeholder={`粘贴你的过往作品示例（建议3-5篇，用 --- 分隔）：\n\n上周发现了一家藏在巷子里的宝藏咖啡馆...\n---\n今天来分享我的晨间护肤流程...\n---\n双十一购物开箱！这次真的买到宝了...`}
          />
          <button onClick={handleLearnStyle} disabled={learnLoading} className="btn-primary">
            {learnLoading ? 'AI 分析中...' : '开始分析我的风格'}
          </button>
          {learnResult && (
            <div className="bg-white rounded-lg p-4 border border-xhs/20">
              <h4 className="text-sm font-semibold mb-2 text-xhs">AI 风格分析结果</h4>
              <pre className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">{learnResult}</pre>
            </div>
          )}
        </div>
      )}

      {/* Persona List */}
      {personas.length > 0 && (
        <div className="space-y-3">
          <h3 className="font-semibold">已创建的人设</h3>
          {personas.map(p => (
            <div key={p.id} className={`card p-4 md:p-6 ${p.is_active ? 'ring-2 ring-xhs' : ''}`}>
              <div className="flex items-start justify-between gap-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1 flex-wrap">
                  <span className="font-medium text-sm">{p.name}</span>
                  <span className="text-xs bg-gray-100 px-2 py-0.5 rounded-full">{p.tone}</span>
                  {p.is_active && <span className="text-xs bg-xhs/10 text-xhs px-2 py-0.5 rounded-full">使用中</span>}
                </div>
                {p.description && <p className="text-xs text-gray-400 truncate">{p.description}</p>}
                {p.keywords && <p className="text-xs text-gray-300 mt-1">关键词：{p.keywords}</p>}
                {p.style_profile && (
                  <p className="text-xs text-xhs/70 mt-1">🎓 已学习个人风格</p>
                )}
              </div>
              <div className="flex gap-1.5 md:gap-2 flex-wrap justify-end flex-shrink-0">
                {!p.is_active && (
                  <button onClick={() => handleActivate(p.id)} className="text-xs text-xhs font-medium px-1">启用</button>
                )}
                <button onClick={() => { setLearnTarget(p.id); setLearnSamples(''); setLearnResult(''); }} className="text-xs text-amber-500 font-medium px-1">🎓</button>
                <button onClick={() => handleEdit(p)} className="text-xs text-gray-400 px-1">编辑</button>
                <button onClick={() => handleDelete(p.id)} className="text-xs text-gray-300 hover:text-red-400 px-1">删除</button>
              </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {personas.length === 0 && (
        <div className="card text-center py-12 text-gray-400 text-sm">
          还没有人设，创建一个让 AI 记住你的品牌风格
        </div>
      )}
    </div>
  );
}
