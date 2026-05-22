import React, { useState, useEffect } from 'react';
import { api } from '../../api';
import { STYLES, LoadingSpinner, ResultCard, extractTitle } from './shared';

export function CoverTab({ user, toast, navigate, doApi, loading, saveDraft, initialValues, setUser }) {
  const [coverIn, setCoverIn] = useState('');
  const [coverOut, setCoverOut] = useState('');
  const [coverMode, setCoverMode] = useState('prompt');
  const [coverImage, setCoverImage] = useState(null);
  const [coverImageLoading, setCoverImageLoading] = useState(false);

  useEffect(() => {
    if (initialValues?.input) {
      setCoverIn(initialValues.input);
      if (initialValues?.content) {
        if (initialValues.type === 'cover_prompt') setCoverOut(initialValues.content);
      }
    }
  }, [initialValues]);

  const handleImageGen = async () => {
    setCoverImageLoading(true);
    try {
      const d = await api.generateCover({ content: coverIn });
      setCoverImage(d);
      api.getMe().then(d => setUser(d.user)).catch(err => console.error('getMe failed:', err));
    } catch (err) {
      if (err.message?.includes('额度')) navigate('/pricing');
      else toast.error(err.message || '生成失败');
    } finally { setCoverImageLoading(false); }
  };

  return (
    <div className="space-y-4">
      <div className="card space-y-4">
        <div className="flex gap-2">
          <button onClick={() => { setCoverMode('prompt'); setCoverOut(''); }}
            className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${coverMode === 'prompt' ? 'bg-xhs text-white' : 'bg-gray-100 text-gray-600'}`}>
            生成提示词</button>
          <button onClick={() => { setCoverMode('image'); setCoverImage(null); }}
            className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${coverMode === 'image' ? 'bg-xhs text-white' : 'bg-gray-100 text-gray-600'}`}>
            直接生成封面图</button>
        </div>
        <textarea className="input-field h-40 resize-none" value={coverIn} onChange={e => setCoverIn(e.target.value)}
          placeholder="粘贴你的笔记内容，AI 帮你生成封面..." />
        {coverMode === 'prompt' ? (
          <button onClick={() => doApi(() => api.coverPrompt({ content: coverIn }), d => setCoverOut(d.content), 'cover_prompt')}
            disabled={!!loading || !coverIn.trim()} className="btn-primary">
            {loading === 'cover_prompt' ? '生成中...' : '生成封面提示词'}
          </button>
        ) : (
          <button onClick={handleImageGen} disabled={coverImageLoading || !coverIn.trim()} className="btn-primary">
            {coverImageLoading ? 'AI 绘图中...' : '生成封面图'}
          </button>
        )}
      </div>
      {coverMode === 'prompt' ? (
        <ResultCard result={coverOut} loading={loading === 'cover_prompt'} emptyText="AI 生成 Midjourney/DALL-E 封面图提示词"
          onSave={() => saveDraft(coverIn, coverOut, 'cover_prompt')} scheduleTitle={coverIn} />
      ) : coverImageLoading ? (
        <div className="card"><LoadingSpinner text="AI 正在绘制封面图，请稍候..." /></div>
      ) : coverImage ? (
        <div className="card space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold">生成结果</h3>
            <button onClick={() => saveDraft(coverIn, coverImage.imageUrl + '\n' + coverImage.prompt, 'cover_image')}
              className="text-xs text-gray-400 hover:text-xhs">💾 保存</button>
          </div>
          <img src={coverImage.imageUrl} alt="AI 封面图" className="w-full rounded-lg shadow-md"
            onError={e => { e.target.style.display = 'none'; e.target.nextSibling.style.display = 'block'; }} />
          <div className="hidden text-gray-400 text-sm text-center py-8">图片加载失败，请重试</div>
          <p className="text-xs text-gray-400 mt-2">图片提示词：{coverImage.prompt}</p>
          <div className="flex gap-2">
            <a href={coverImage.imageUrl} target="_blank" rel="noreferrer" className="flex-1 text-center py-2 bg-xhs text-white rounded-lg text-sm font-medium">查看原图</a>
            <button onClick={() => {
              fetch(coverImage.imageUrl).then(r => r.blob()).then(b => {
                const a = document.createElement('a'); a.href = URL.createObjectURL(b);
                a.download = 'cover.jpg'; a.click();
              }).catch(() => toast.error('下载失败'));
            }} className="flex-1 py-2 bg-gray-100 text-gray-700 rounded-lg text-sm font-medium">下载图片</button>
          </div>
        </div>
      ) : (
        <div className="card"><p className="text-gray-400 text-sm text-center py-16">输入内容，AI 直接生成小红书封面图</p></div>
      )}
    </div>
  );
}

export function ImageToNoteTab({ user, toast, navigate, doStreamApi, loading, setError, saveDraft }) {
  const [img2NoteFile, setImg2NoteFile] = useState(null);
  const [img2NotePreview, setImg2NotePreview] = useState('');
  const [img2NoteStyle, setImg2NoteStyle] = useState('推荐');
  const [img2NoteResult, setImg2NoteResult] = useState('');

  const handleRun = () => {
    if (!img2NotePreview || !img2NoteFile) return;
    const base64 = img2NotePreview.split(',')[1];
    doStreamApi((cb) => api.stream.imageToNote({ image: base64, style: img2NoteStyle }, cb), setImg2NoteResult, 'img2note');
  };

  return (
    <div className="grid md:grid-cols-2 gap-6">
      <div className="card space-y-4">
        <p className="text-sm text-gray-500">上传一张图片，AI 识别图片内容并生成小红书笔记</p>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">选择风格</label>
          <div className="flex flex-wrap gap-2">
            {STYLES.map(s => (
              <button key={s.id} onClick={() => setImg2NoteStyle(s.id)}
                className={`px-3 py-1.5 rounded-full text-sm transition-colors ${img2NoteStyle === s.id ? 'bg-xhs text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>
                {s.icon} {s.label}</button>
            ))}
          </div>
        </div>
        <div className={`border-2 border-dashed rounded-xl text-center transition-colors cursor-pointer outline-none ${img2NotePreview ? 'p-2' : 'py-12 px-4'} ${img2NoteFile ? 'border-xhs/40 bg-xhs/5' : 'border-gray-300 hover:border-xhs/50 focus:border-xhs/50'}`}
          onClick={() => document.getElementById('img2note-input').click()}
          onDragOver={e => { e.preventDefault(); e.currentTarget.classList.add('border-xhs'); }}
          onDragLeave={e => e.currentTarget.classList.remove('border-xhs')}
          onPaste={e => {
            const items = e.clipboardData?.items;
            if (!items) return;
            for (const item of items) {
              if (item.type.startsWith('image/')) {
                e.preventDefault();
                const f = item.getAsFile();
                setImg2NoteFile(f);
                const r = new FileReader(); r.onload = ev => setImg2NotePreview(ev.target.result); r.readAsDataURL(f);
                break;
              }
            }
          }}
          tabIndex={0}
          onDrop={e => {
            e.preventDefault(); e.currentTarget.classList.remove('border-xhs');
            const f = e.dataTransfer.files[0];
            if (f && f.type.startsWith('image/')) {
              setImg2NoteFile(f);
              const r = new FileReader(); r.onload = ev => setImg2NotePreview(ev.target.result); r.readAsDataURL(f);
            }
          }}>
          {img2NotePreview ? <img src={img2NotePreview} alt="预览" className="max-h-48 mx-auto rounded-lg" /> :
            <div className="text-gray-400"><div className="text-3xl mb-2">📷</div><p className="text-sm">点击上传、拖拽或 Ctrl+V 粘贴</p><p className="text-xs mt-1">支持 JPG、PNG、WebP，最大 10MB</p></div>}
          <input id="img2note-input" type="file" accept="image/*" className="hidden"
            onChange={e => {
              const f = e.target.files[0]; if (!f) return;
              setImg2NoteFile(f);
              const r = new FileReader(); r.onload = ev => setImg2NotePreview(ev.target.result); r.readAsDataURL(f);
            }} />
        </div>
        {img2NoteFile && (
          <button onClick={handleRun} disabled={!!loading} className="btn-primary w-full">
            {loading === 'img2note' ? 'AI 识别中...' : '生成笔记'}
          </button>
        )}
      </div>
      <ResultCard result={img2NoteResult} loading={loading === 'img2note'} emptyText="上传图片，选择风格，AI 帮你写笔记"
        onSave={() => saveDraft(img2NoteStyle, img2NoteResult, 'note')} scheduleTitle={img2NoteStyle} />
    </div>
  );
}

export function BatchUnifyTab({ user, toast, navigate, setError, loading, setLoading, setUser }) {
  const [batchFiles, setBatchFiles] = useState([]);
  const [batchPreviews, setBatchPreviews] = useState([]);
  const [batchStyle, setBatchStyle] = useState('ins风');
  const [batchResults, setBatchResults] = useState(null);

  const handleRun = async () => {
    setError('');
    setLoading('batchunify');
    setBatchResults(null);
    try {
      const images = batchPreviews.map(p => p.split(',')[1]);
      const data = await api.batchUnify({ images, style: batchStyle });
      setBatchResults(data);
      api.getMe().then(d => setUser(d.user)).catch(err => console.error('getMe failed:', err));
    } catch (err) {
      if (err.code === 'NO_CREDITS') navigate(user?.isGuest ? '/register' : '/pricing');
      else setError(err.message || '批量处理失败');
    } finally { setLoading(''); }
  };

  const handleFiles = (files) => {
    const imgs = Array.from(files).filter(f => f.type.startsWith('image/')).slice(0, 9);
    setBatchFiles(imgs);
    Promise.all(imgs.map(f => new Promise(res => { const r = new FileReader(); r.onload = ev => res(ev.target.result); r.readAsDataURL(f); }))).then(setBatchPreviews);
  };

  return (
    <div className="space-y-6">
      <div className="card space-y-4">
        <p className="text-sm text-gray-500">上传2-9张产品图，AI 识别每张内容后统一风格输出成套图</p>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">统一风格</label>
          <div className="flex flex-wrap gap-2">
            {['ins风', '高级感', '清新自然', '温暖治愈', '极简白'].map(s => (
              <button key={s} onClick={() => setBatchStyle(s)}
                className={`px-3 py-1.5 rounded-full text-sm transition-colors ${batchStyle === s ? 'bg-xhs text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>{s}</button>
            ))}
          </div>
        </div>
        <div className={`border-2 border-dashed rounded-xl p-4 transition-colors outline-none ${batchPreviews.length > 0 ? 'border-xhs/40 bg-xhs/5' : 'border-gray-300 hover:border-xhs/50 focus:border-xhs/50'}`}
          onDragOver={e => { e.preventDefault(); e.currentTarget.classList.add('border-xhs'); }}
          onDragLeave={e => e.currentTarget.classList.remove('border-xhs')}
          onPaste={e => {
            const items = e.clipboardData?.items;
            if (!items) return;
            for (const item of items) {
              if (item.type.startsWith('image/')) {
                e.preventDefault();
                const f = item.getAsFile();
                setBatchFiles(prev => [...prev, f]);
                const r = new FileReader();
                r.onload = ev => setBatchPreviews(prev => [...prev, ev.target.result]);
                r.readAsDataURL(f);
                break;
              }
            }
          }}
          tabIndex={0}
          onDrop={e => { e.preventDefault(); e.currentTarget.classList.remove('border-xhs'); handleFiles(e.dataTransfer.files); }}>
          <input id="batch-input" type="file" accept="image/*" multiple className="hidden" onChange={e => handleFiles(e.target.files)} />
          {batchPreviews.length > 0 ? (
            <div className="grid grid-cols-3 gap-2">{batchPreviews.map((p, i) => <img key={i} src={p} alt={`${i+1}`} className="w-full aspect-[3/4] object-cover rounded-lg" />)}</div>
          ) : (
            <div onClick={() => document.getElementById('batch-input').click()} className="text-center py-8 cursor-pointer text-gray-400">
              <div className="text-3xl mb-2">🖼️</div><p className="text-sm">上传、拖拽或 Ctrl+V 粘贴</p><p className="text-xs mt-1">支持 JPG、PNG、WebP · 2-9张</p>
            </div>
          )}
        </div>
        {batchFiles.length >= 2 && (
          <button onClick={handleRun} disabled={!!loading} className="btn-primary w-full">
            {loading === 'batchunify' ? 'AI 统一风格中...' : `统一为 ${batchStyle} 风格`}
          </button>
        )}
      </div>
      {loading === 'batchunify' && <div className="card"><LoadingSpinner text="AI 正在逐张统一风格，请稍候..." /></div>}
      {batchResults && (
        <div className="card space-y-4">
          <h3 className="font-semibold">生成结果 ({batchResults.results?.filter(r => r.imageUrl).length || 0}/{batchResults.results?.length || 0})</h3>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {batchResults.results?.map((r, i) => (
              <div key={i} className={`border rounded-lg overflow-hidden ${r.imageUrl ? '' : 'border-red-200 bg-red-50'}`}>
                {r.imageUrl ? <img src={r.imageUrl} alt={r.description} className="w-full aspect-[3/4] object-cover" onError={e => { e.target.style.display = 'none'; e.target.nextSibling.style.display = 'flex'; }} /> : null}
                <div className={`${r.imageUrl ? 'hidden' : 'flex'} items-center justify-center w-full aspect-[3/4] text-xs text-red-400 text-center p-2`}>{r.error || '生成失败'}</div>
                <div className="p-2">
                  <p className="text-xs text-gray-500 truncate">{r.description}</p>
                  {r.imageUrl && (
                    <div className="flex gap-2 mt-1">
                      <a href={r.imageUrl} target="_blank" rel="noreferrer" className="text-xs text-xhs">查看</a>
                      <button onClick={() => { fetch(r.imageUrl).then(r => r.blob()).then(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `unify_${i+1}.jpg`; a.click(); }).catch(() => toast.error('下载失败')); }} className="text-xs text-gray-400">下载</button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function MultiTab({ user, toast, doApi, loading, saveDraft, saving, initialValues }) {
  const [multiIn, setMultiIn] = useState('');
  const [multiOut, setMultiOut] = useState(null);

  useEffect(() => {
    if (initialValues?.input) {
      setMultiIn(initialValues.input);
    }
  }, [initialValues]);

  return (
    <div className="space-y-4">
      <div className="card space-y-4">
        <p className="text-sm text-gray-500">输入一篇笔记，AI 同时改编为抖音、公众号、知乎、微博、朋友圈 5 个平台的版本</p>
        <textarea className="input-field h-40 resize-none" value={multiIn} onChange={e => setMultiIn(e.target.value)}
          placeholder="粘贴你的笔记内容，一键适配多平台..." />
        <button onClick={() => doApi(() => api.multiPlatform({ content: multiIn }), d => setMultiOut(d.platforms), 'multi')}
          disabled={!!loading || !multiIn.trim()} className="btn-primary">
          {loading === 'multi' ? '改编中...' : '一键改写多平台'}
        </button>
      </div>
      {multiOut && (
        <div className="flex justify-end">
          <button onClick={() => saveDraft(multiIn, JSON.stringify(multiOut), 'multi')} className="text-sm text-gray-400 hover:text-xhs mb-2">
            {saving ? '保存中...' : '💾 全部保存到草稿箱'}
          </button>
        </div>
      )}
      {multiOut ? (
        <div className="space-y-4">
          {Object.entries(multiOut).map(([platform, text]) => (
            <div key={platform} className="card">
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-semibold">
                  {platform === '抖音' && '🎵 抖音'}{platform === '公众号' && '📰 公众号'}
                  {platform === '知乎' && '💡 知乎'}{platform === '微博' && '🔥 微博'}{platform === '朋友圈' && '💬 朋友圈'}
                </h3>
                <button onClick={() => { navigator.clipboard?.writeText(text).then(() => toast.success('已复制到剪贴板')); }}
                  className="text-xs text-xhs">复制</button>
              </div>
              <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">{text}</p>
            </div>
          ))}
        </div>
      ) : loading === 'multi' ? (
        <div className="card"><LoadingSpinner text="AI 正在为 5 个平台改编内容..." /></div>
      ) : (
        <div className="card"><p className="text-gray-400 text-sm text-center py-16">支持 5 大平台：抖音 · 公众号 · 知乎 · 微博 · 朋友圈</p></div>
      )}
    </div>
  );
}

export function VideoScriptTab({ user, toast, doStreamApi, loading, saveDraft, initialValues, submitRef }) {
  const [topic, setTopic] = useState('');
  const [style, setStyle] = useState('好物推荐');
  const [duration, setDuration] = useState('60秒');
  const [result, setResult] = useState('');

  useEffect(() => {
    if (initialValues?.input) {
      setTopic(initialValues.input);
      if (initialValues?.content) setResult(initialValues.content);
    }
  }, [initialValues]);

  const handleGenerate = () => doStreamApi((cb) => api.stream.videoScript({ topic, style, duration }, cb), setResult, 'videoscript');
  useEffect(() => { submitRef && (submitRef.current = handleGenerate); }, [topic, style, duration]);

  const videoStyles = ['好物推荐', '干货教程', '生活vlog', '探店打卡', '剧情反转', '测评对比'];
  const durations = ['15秒', '30秒', '60秒', '90秒', '3分钟'];

  return (
    <div className="grid md:grid-cols-2 gap-6">
      <div className="card space-y-4">
        <p className="text-sm text-gray-500">输入主题，AI 生成短视频分镜脚本：钩子 → 分镜 → 口播 → BGM → CTA</p>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">视频主题 *</label>
          <textarea className="input-field h-24 resize-none" value={topic} onChange={e => setTopic(e.target.value)}
            placeholder="例如：推荐一款适合油皮的平价洗面奶...（越具体脚本越精准）" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">视频风格</label>
          <div className="flex flex-wrap gap-2">
            {videoStyles.map(s => (
              <button key={s} onClick={() => setStyle(s)}
                className={`px-3 py-1.5 rounded-full text-sm transition-colors ${style === s ? 'bg-xhs text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>
                {s}</button>
            ))}
          </div>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">目标时长</label>
          <div className="flex flex-wrap gap-2">
            {durations.map(d => (
              <button key={d} onClick={() => setDuration(d)}
                className={`px-3 py-1.5 rounded-full text-sm transition-colors ${duration === d ? 'bg-xhs text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>
                {d}</button>
            ))}
          </div>
        </div>
        <button
          onClick={handleGenerate}
          disabled={!!loading || !topic.trim()} className="btn-primary w-full">
          {loading === 'videoscript' ? 'AI 创作中...' : '🎬 生成视频脚本'}
        </button>
      </div>
      <ResultCard result={result} loading={loading === 'videoscript'} emptyText="输入视频主题，AI 生成分镜脚本、口播、BGM建议"
        onSave={() => saveDraft(extractTitle(result) || topic, result, 'video_script')} scheduleTitle={extractTitle(result) || topic} />
    </div>
  );
}
