import React, { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../App';
import { api } from '../api';

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPwd, setShowPwd] = useState(false);

  // Forgot password flow
  const [forgotMode, setForgotMode] = useState(false);
  const [forgotStep, setForgotStep] = useState(1); // 1=enter email, 2=answer question+new pw
  const [forgotQuestion, setForgotQuestion] = useState('');
  const [forgotAnswer, setForgotAnswer] = useState('');
  const [forgotNewPw, setForgotNewPw] = useState('');
  const [forgotMsg, setForgotMsg] = useState('');

  if (user) return <Navigate to="/" />;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await api.login({ email, password });
      login(data.token, data.user);
      navigate('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleForgotVerify = async () => {
    if (!email) return setForgotMsg('请输入邮箱');
    setForgotMsg('');
    setLoading(true);
    try {
      const d = await api.forgotPasswordVerify(email);
      setForgotQuestion(d.question);
      setForgotStep(2);
    } catch (err) {
      setForgotMsg(err.message || '验证失败');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotReset = async () => {
    if (!forgotAnswer || !forgotNewPw) return setForgotMsg('请填写完整');
    setForgotMsg('');
    setLoading(true);
    try {
      await api.forgotPasswordReset({ email, answer: forgotAnswer, newPassword: forgotNewPw });
      setForgotMsg('密码重置成功！请返回登录');
      setTimeout(() => {
        setForgotMode(false);
        setForgotStep(1);
        setForgotMsg('');
        setForgotAnswer('');
        setForgotNewPw('');
      }, 2000);
    } catch (err) {
      setForgotMsg(err.message || '重置失败');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-xhs mb-2">灵墨AI</h1>
          <p className="text-gray-500">AI驱动的内容创作工具</p>
        </div>
        <div className="card">
          {!forgotMode ? (
            <>
              <h2 className="text-xl font-semibold mb-6 text-center">登录</h2>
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
                <button type="submit" disabled={loading} className="btn-primary w-full">
                  {loading ? '登录中...' : '登录'}
                </button>
              </form>
              <div className="flex items-center justify-between mt-4">
                <p className="text-sm text-gray-500">
                  还没有账号？<Link to="/register" className="text-xhs font-medium">立即注册</Link>
                </p>
                <button
                  onClick={() => { setForgotMode(true); setForgotStep(1); setForgotMsg(''); }}
                  className="text-sm text-gray-400 hover:text-gray-600"
                >
                  忘记密码？
                </button>
              </div>
            </>
          ) : (
            <>
              <h2 className="text-xl font-semibold mb-6 text-center">找回密码</h2>
              {forgotMsg && (
                <div className={`px-4 py-3 rounded-lg mb-4 text-sm ${forgotMsg.includes('成功') ? 'bg-green-50 text-green-600' : 'bg-red-50 text-red-600'}`}>
                  {forgotMsg}
                </div>
              )}
              {forgotStep === 1 ? (
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">请输入注册邮箱</label>
                    <input
                      type="email"
                      className="input-field"
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      placeholder="your@email.com"
                    />
                  </div>
                  <button onClick={handleForgotVerify} disabled={loading} className="btn-primary w-full">
                    {loading ? '验证中...' : '下一步'}
                  </button>
                  <button onClick={() => setForgotMode(false)} className="w-full text-sm text-gray-400 hover:text-gray-600 py-2">
                    返回登录
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  <p className="text-sm text-gray-600 bg-gray-50 p-3 rounded-lg">
                    密保问题：<span className="font-medium">{forgotQuestion}</span>
                  </p>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">密保答案</label>
                    <input
                      type="text"
                      className="input-field"
                      value={forgotAnswer}
                      onChange={e => setForgotAnswer(e.target.value)}
                      placeholder="输入你的答案"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">新密码</label>
                    <input
                      type="password"
                      className="input-field"
                      value={forgotNewPw}
                      onChange={e => setForgotNewPw(e.target.value)}
                      placeholder="至少6位"
                    />
                  </div>
                  <button onClick={handleForgotReset} disabled={loading} className="btn-primary w-full">
                    {loading ? '重置中...' : '重置密码'}
                  </button>
                  <button onClick={() => setForgotMode(false)} className="w-full text-sm text-gray-400 hover:text-gray-600 py-2">
                    返回登录
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
