import React, { useState } from 'react';
import { useAuth } from '../App';
import { api } from '../api';

const SECURITY_QUESTIONS = [
  '你的小学全名叫什么？',
  '你妈妈的名字叫什么？',
  '你最喜欢的动物是什么？',
  '你出生的城市是哪里？',
  '你最喜欢的电影是哪一部？',
];

export default function RegistrationModal({ onClose, onSwitchToLogin }) {
  const { login } = useAuth();
  const [step, setStep] = useState(1); // 1=gift card, 2=form
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [name, setName] = useState('');
  const [securityQuestion, setSecurityQuestion] = useState(SECURITY_QUESTIONS[0]);
  const [securityAnswer, setSecurityAnswer] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');
    if (password !== confirmPassword) {
      setError('两次输入的密码不一致');
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await api.register({ email, password, name, securityQuestion, securityAnswer });
      login(data.token, data.user);
      onClose();
    } catch (err) {
      if (err.code === 'IP_REGISTERED') {
        setError('该设备已注册过账号，请直接登录');
      } else {
        setError(err.message || '注册失败');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={onClose}>
      <div className="bg-white rounded-2xl p-6 max-w-md w-full mx-4 max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
        {step === 1 ? (
          <div className="text-center">
            <div className="text-5xl mb-4">🎁</div>
            <h3 className="text-xl font-bold mb-2">注册即送 3 次免费使用</h3>
            <p className="text-gray-500 text-sm mb-6">
              注册后数据永久保存，换设备也能继续创作
            </p>
            <div className="space-y-3">
              <button
                onClick={() => setStep(2)}
                className="btn-primary w-full text-base"
              >
                立即注册
              </button>
              <button
                onClick={onClose}
                className="w-full py-2.5 text-sm text-gray-400 hover:text-gray-600 transition-colors"
              >
                下次一定
              </button>
            </div>
          </div>
        ) : (
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold">创建账号</h3>
              <button onClick={() => setStep(1)} className="text-gray-300 hover:text-gray-500">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
              </button>
            </div>
            {error && (
              <div className="bg-red-50 text-red-600 px-4 py-3 rounded-lg mb-4 text-sm">{error}</div>
            )}
            <form onSubmit={handleRegister} className="space-y-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">邮箱 *</label>
                <input
                  type="email"
                  className="input-field"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="your@email.com"
                  required
                  autoFocus
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">昵称</label>
                <input
                  type="text"
                  className="input-field"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder="怎么称呼你？（选填）"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">密码 *</label>
                <input
                  type="password"
                  className="input-field"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="至少8位，含字母和数字"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">确认密码 *</label>
                <input
                  type="password"
                  className="input-field"
                  value={confirmPassword}
                  onChange={e => setConfirmPassword(e.target.value)}
                  placeholder="再次输入密码"
                  required
                />
              </div>
              <div className="border-t pt-3">
                <p className="text-xs text-gray-400 mb-2">用于找回密码，请认真填写</p>
                <label className="block text-sm font-medium text-gray-700 mb-1">密保问题</label>
                <select
                  className="input-field mb-2"
                  value={securityQuestion}
                  onChange={e => setSecurityQuestion(e.target.value)}
                >
                  {SECURITY_QUESTIONS.map(q => (
                    <option key={q} value={q}>{q}</option>
                  ))}
                </select>
                <label className="block text-sm font-medium text-gray-700 mb-1">密保答案</label>
                <input
                  type="text"
                  className="input-field"
                  value={securityAnswer}
                  onChange={e => setSecurityAnswer(e.target.value)}
                  placeholder="输入你的答案"
                  required
                />
              </div>
              <button type="submit" disabled={loading} className="btn-primary w-full">
                {loading ? '注册中...' : '免费注册 · 送3次使用'}
              </button>
            </form>
            <p className="text-center text-xs text-gray-400 mt-3">
              已有账号？
              <span className="text-xhs cursor-pointer" onClick={() => { onClose(); onSwitchToLogin && onSwitchToLogin(); }}>
                去登录
              </span>
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
