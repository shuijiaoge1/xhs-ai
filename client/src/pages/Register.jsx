import React, { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../App';
import { api } from '../api';

const SECURITY_QUESTIONS = [
  '你的小学全名叫什么？',
  '你妈妈的名字叫什么？',
  '你最喜欢的动物是什么？',
  '你出生的城市是哪里？',
  '你最喜欢的电影是哪一部？',
];

export default function Register() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [securityQuestion, setSecurityQuestion] = useState(SECURITY_QUESTIONS[0]);
  const [securityAnswer, setSecurityAnswer] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPwd, setShowPwd] = useState(false);
  const [confirmPwd, setConfirmPwd] = useState('');

  if (user) return <Navigate to="/" />;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!email || !password || !securityAnswer) { setError('请填写所有必填字段'); return; }
    if (password !== confirmPwd) { setError('两次密码不一致'); return; }
    setLoading(true);
    try {
      const data = await api.register({ email, password, name, securityQuestion, securityAnswer });
      login(data.token, data.user);
      navigate('/');
    } catch (err) {
      if (err.code === 'IP_REGISTERED') {
        setError('该设备已注册过账号，请直接登录或使用其他设备注册');
      } else {
        setError(err.message || '注册失败');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-xhs mb-2">灵墨AI</h1>
          <p className="text-gray-500">注册送3次免费使用，数据永久保存</p>
        </div>
        <div className="card">
          <h2 className="text-xl font-semibold mb-6 text-center">免费注册</h2>
          {error && (
            <div className="bg-red-50 text-red-600 px-4 py-3 rounded-lg mb-4 text-sm">{error}</div>
          )}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">邮箱</label>
              <input
                type="email"
                className="input-field"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="your@email.com"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">昵称（选填）</label>
              <input
                type="text"
                className="input-field"
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="怎么称呼你？"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">密码</label>
              <div className="relative">
                <input
                  type={showPwd ? 'text' : 'password'}
                  className="input-field pr-10"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="至少6位"
                  required
                />
                <button type="button" onClick={() => setShowPwd(!showPwd)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-xs">
                  {showPwd ? '隐藏' : '显示'}
                </button>
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">确认密码</label>
              <input
                type={showPwd ? 'text' : 'password'}
                className={`input-field ${confirmPwd && password !== confirmPwd ? 'border-red-300 focus:ring-red/30 focus:border-red-400' : ''}`}
                value={confirmPwd}
                onChange={e => setConfirmPwd(e.target.value)}
                placeholder="再次输入密码"
                required
              />
              {confirmPwd && password !== confirmPwd && (
                <p className="text-xs text-red-500 mt-0.5">两次密码不一致</p>
              )}
            </div>
            <div className="border-t pt-3">
              <p className="text-xs text-gray-400 mb-2">以下信息用于找回密码，请认真填写</p>
              <label className="block text-sm font-medium text-gray-700 mb-1">密保问题</label>
              <select
                className="input-field mb-3"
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
          <p className="text-center text-sm text-gray-500 mt-4">
            已有账号？<Link to="/login" className="text-xhs font-medium">去登录</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
