import React, { useState, useEffect, useRef } from 'react';
import { api } from '../../api';
import { STYLES, LoadingSpinner } from './shared';
import { exportImageCard, exportMarkdown } from '../../utils/export';

export default function PackageTab({ user, setUser, toast, navigate, doStreamApi, loading, error, setError, retryRef, saveDraft, initialValues, submitRef }) {
  const [topic, setTopic] = useState('');
  const [style, setStyle] = useState('推荐');
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [reference, setReference] = useState('');
  const [result, setResult] = useState(null);
  const abortRef = useRef(null);

  useEffect(() => {
    if (initialValues?.input) {
      setTopic(initialValues.input);
    }
  }, [initialValues]);

  useEffect(() => { submitRef.current = handleRun; }, [topic, style, imagePreview, reference]);

  const handleRun = () => {
    if (!topic.trim()) return toast.warning('请输入创作主题');
    // Abort any in-flight request
    if (abortRef.current) abortRef.current.abort();

    const abortController = new AbortController();
    abortRef.current = abortController;

    let timedOut = false;
    let timeoutId;
    const resetTimeout = () => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => {
        timedOut = true;
        abortController.abort();
        setError('生成超时（60秒无新内容），内容已保留，点击重试继续');
      }, 60000);
    };

    const run = () => {
      setError('');
      setLoading('package');
      let text = '';
      retryRef.current = { fn: run, isStream: true };
      resetTimeout();
      api.stream.generatePackage({
        topic: topic.trim(),
        style,
        image: imagePreview ? imagePreview.split(',')[1] : null,
        reference: reference || null,
      }, {
        onToken: (token) => {
          text += token;
          resetTimeout();
          const titleMatch = text.match(/【标题】\s*([\s\S]*?)(?=【正文】|$)/);
          const bodyMatch = text.match(/【正文】\s*([\s\S]*?)(?=【标签】|$)/);
          const tagsMatch = text.match(/【标签】\s*([\s\S]*?)$/);
          setResult({
            title: titleMatch ? titleMatch[1].trim() : '',
            body: bodyMatch ? bodyMatch[1].trim() : '',
            hashtags: tagsMatch ? tagsMatch[1].trim() : '',
            coverImage: null,
          });
        },
        signal: abortController.signal,
      }).then(() => {
        retryRef.current = null;
        abortRef.current = null;
        api.getMe().then(d => setUser(d.user)).catch(err => console.error('getMe failed:', err));
      }).catch((err) => {
        if (err.name === 'AbortError') {
          if (!timedOut) setError('连接中断，内容已保留，点击重试继续');
        } else if (err.code === 'NO_CREDITS') {
          retryRef.current = null;
          abortRef.current = null;
          if (err.isGuest) setError('试用次数已用完，免费注册后继续使用');
          else navigate('/pricing');
        } else if (err.message === 'Failed to fetch' || err.message?.includes('NetworkError')) {
          setError('网络连接中断，内容已保留，点击重试继续');
        } else setError(err.message || err.error || '请求失败');
      }).finally(() => {
        clearTimeout(timeoutId);
        setLoading('');
      });
    };
    run();
  };

  const copy = (text) => {
    navigator.clipboard?.writeText(text).then(() => toast.success('已复制到剪贴板')).catch(() => {});
  };

  return (
    <div className="space-y-6">
      <div className="card space-y-4">
        <h3 className="font-semibold text-lg">🚀 一键创作完整笔记</h3>
        <p className="text-sm text-gray-500">输入主题，选风格，一键生成标题+正文+标签+封面</p>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">创作主题 *</label>
          <input className="input-field" value={topic} onChange={e => setTopic(e.target.value)}
            placeholder="例如：学生党平价洗面奶推荐，适合油皮不超过50元..." />
        </div>
        <div className="flex flex-wrap gap-4">
          <div className="flex-1 min-w-[200px]">
            <label className="block text-sm font-medium text-gray-700 mb-1">选择风格</label>
            <div className="flex flex-wrap gap-1.5">
              {STYLES.map(s => (
                <button key={s.id} onClick={() => setStyle(s.id)}
                  className={`px-2.5 py-1 rounded-full text-xs transition-colors ${style === s.id ? 'bg-xhs text-white' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}>
                  {s.icon} {s.label}
                </button>
              ))}
            </div>
          </div>
          <div className="flex-1 min-w-[200px]">
            <label className="block text-sm font-medium text-gray-700 mb-1">上传图片（可选）</label>
            <div onClick={() => document.getElementById('pkg-img-input').click()}
              onPaste={e => {
                const items = e.clipboardData?.items;
                if (!items) return;
                for (const item of items) {
                  if (item.type.startsWith('image/')) {
                    e.preventDefault();
                    const f = item.getAsFile();
                    setImageFile(f);
                    const r = new FileReader();
                    r.onload = ev => setImagePreview(ev.target.result);
                    r.readAsDataURL(f);
                    break;
                  }
                }
              }}
              tabIndex={0}
              className={`border-2 border-dashed rounded-lg text-center cursor-pointer transition-colors outline-none ${imagePreview ? 'p-1 border-xhs/40' : 'p-2 border-gray-300 hover:border-xhs/50 focus:border-xhs/50'}`}>
              {imagePreview ? <img src={imagePreview} className="h-16 mx-auto rounded" alt="" /> :
               <span className="text-xs text-gray-400">📷 点击上传 / Ctrl+V 粘贴</span>}
              <input id="pkg-img-input" type="file" accept="image/*" className="hidden"
                onChange={e => {
                  const f = e.target.files[0];
                  if (!f) return;
                  setImageFile(f);
                  const r = new FileReader();
                  r.onload = ev => setImagePreview(ev.target.result);
                  r.readAsDataURL(f);
                }} />
            </div>
          </div>
        </div>
        <details className="text-sm">
          <summary className="text-gray-400 cursor-pointer hover:text-gray-600">粘贴参考爆款（可选）</summary>
          <textarea className="input-field h-24 resize-none mt-2" value={reference}
            onChange={e => setReference(e.target.value)} placeholder="粘贴一篇你喜欢的爆款笔记，AI 会参考其风格..." />
        </details>
        <button onClick={handleRun} disabled={!!loading || !topic.trim()}
          className="btn-primary w-full text-base py-3">
          {loading === 'package' ? 'AI 正在创作...' : '🚀 一键生成完整笔记'}
        </button>
      </div>

      {loading === 'package' ? (
        <div className="card"><LoadingSpinner text="AI 正在为你创作完整笔记包..." /></div>
      ) : result ? (
        <div className="space-y-3">
          <div className="flex items-center justify-end gap-2">
            <button
              onClick={() => exportImageCard({ title: result.title, body: result.body, hashtags: result.hashtags, topic })}
              className="text-xs px-3 py-1.5 bg-xhs text-white rounded-lg hover:bg-red-600 transition-colors"
            >📸 导出图片卡片</button>
            <button
              onClick={() => exportMarkdown(`# ${result.title}\n\n${result.body}\n\n${result.hashtags}`, topic || '小红书笔记')}
              className="text-xs px-3 py-1.5 bg-gray-100 text-gray-600 rounded-lg hover:bg-gray-200 transition-colors"
            >📄 导出 Markdown</button>
          </div>
          <div className="grid md:grid-cols-3 gap-4">
          <div className="card text-center">
            <h3 className="font-semibold text-sm mb-2">封面图</h3>
            {result.coverImage ? (
              <div className="space-y-2">
                <img src={result.coverImage} alt="封面" className="w-full rounded-lg"
                  onError={e => { e.target.style.display = 'none'; e.target.nextSibling.style.display = 'block'; }} />
                <div className="hidden text-xs text-gray-400 py-8">图片加载中...</div>
                <div className="flex gap-2 text-xs">
                  <a href={result.coverImage} target="_blank" rel="noreferrer" className="text-xhs">查看原图</a>
                  <button onClick={() => {
                    fetch(result.coverImage).then(r => r.blob()).then(b => {
                      const a = document.createElement('a'); a.href = URL.createObjectURL(b);
                      a.download = 'cover.jpg'; a.click();
                    });
                  }} className="text-gray-400">下载</button>
                </div>
              </div>
            ) : <p className="text-gray-400 text-sm py-8">封面生成中...</p>}
          </div>
          <div className="md:col-span-2 space-y-3">
            <div className="card">
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-semibold text-sm">标题</h3>
                <button onClick={() => copy(result.title)} className="text-xs text-xhs">复制</button>
              </div>
              <p className="text-gray-800 font-medium">{result.title}</p>
            </div>
            <div className="card">
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-semibold text-sm">正文</h3>
                <div className="flex gap-2">
                  <button onClick={() => saveDraft(result.title, result.body, 'note')} className="text-xs text-gray-400 hover:text-xhs">💾 保存</button>
                  <button onClick={() => copy(result.body)} className="text-xs text-xhs">复制</button>
                </div>
              </div>
              <div className="prose prose-sm max-w-none whitespace-pre-wrap text-gray-700 leading-relaxed">{result.body}</div>
            </div>
            <div className="card">
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-semibold text-sm">标签</h3>
                <button onClick={() => copy(result.hashtags)} className="text-xs text-xhs">复制</button>
              </div>
              <p className="text-xhs text-sm">{result.hashtags}</p>
            </div>
          </div>
        </div>
        </div>
      ) : (
        <div className="card text-center py-12 text-gray-400 text-sm">
          <div className="text-4xl mb-3">✨</div>
          输入主题，一键生成标题 · 正文 · 标签 · 封面
        </div>
      )}
    </div>
  );
}
