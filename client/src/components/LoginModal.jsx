import React, { useState } from 'react';
import { useAuth } from '../App';
import { api } from '../api';

export default function LoginModal({ onClose, onSwitchToRegister }) {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Forgot password
  const [forgotMode, setForgotMode] = useState(false);
  const [forgotStep, setForgotStep] = useState(1);
  const [forgotQuestion, setForgotQuestion] = useState('');
  const [forgotAnswer, setForgotAnswer] = useState('');
  const [forgotNewPw, setForgotNewPw] = useState('');
  const [forgotMsg, setForgotMsg] = useState('');
  const [forgotEmail, setForgotEmail] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await api.login({ email, password });
      login(data.token, data.user);
      onClose();
    } catch (err) {
      setError(err.message || '登录失败');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotVerify = async () => {
    if (!forgotEmail) return setForgotMsg('请输入邮箱');
    setForgotMsg('');
    setLoading(true);
    try {
      const d = await api.forgotPasswordVerify(forgotEmail);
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
      await api.forgotPasswordReset({ email: forgotEmail, answer: forgotAnswer, newPassword: forgotNewPw });
      setForgotMsg('密码重置成功！');
      setTimeout(() => { setForgotMode(false); setForgotStep(1); setForgotMsg(''); }, 2000);
    } catch (err) {
      setForgotMsg(err.message || '重置失败');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={onClose}>
      <div className="bg-white rounded-2xl p-6 max-w-md w-full mx-4 max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
        {!forgotMode ? (
          <>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold">登录</h3>
              <button onClick={onClose} className="text-gray-300 hover:text-gray-500">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
            {error && (
              <div className="bg-red-50 text-red-600 px-4 py-3 rounded-lg mb-4 text-sm">{error}</div>
            )}
            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">邮箱</label>
                <input type="email" className="input-field" value={email} onChange={e => setEmail(e.target.value)}
                  placeholder="your@email.com" required autoFocus />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">密码</label>
                <input type="password" className="input-field" value={password} onChange={e => setPassword(e.target.value)}
                  placeholder="至少6位" required />
              </div>
              <button type="submit" disabled={loading} className="btn-primary w-full">
                {loading ? '登录中...' : '登录'}
              </button>
            </form>
            <div className="flex items-center justify-between mt-3">
              <button onClick={() => { onClose(); onSwitchToRegister(); }}
                className="text-sm text-xhs font-medium">
                没有账号？去注册
              </button>
              <button onClick={() => { setForgotMode(true); setForgotStep(1); setForgotMsg(''); setForgotEmail(email); }}
                className="text-sm text-gray-400 hover:text-gray-600">
                忘记密码？
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold">找回密码</h3>
              <button onClick={() => setForgotMode(false)} className="text-gray-300 hover:text-gray-500">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
              </button>
            </div>
            {forgotMsg && (
              <div className={`px-4 py-3 rounded-lg mb-4 text-sm ${forgotMsg.includes('成功') ? 'bg-green-50 text-green-600' : 'bg-red-50 text-red-600'}`}>
                {forgotMsg}
              </div>
            )}
            {forgotStep === 1 ? (
              <div className="space-y-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">请输入注册邮箱</label>
                  <input type="email" className="input-field" value={forgotEmail}
                    onChange={e => setForgotEmail(e.target.value)} placeholder="your@email.com" autoFocus />
                </div>
                <button onClick={handleForgotVerify} disabled={loading} className="btn-primary w-full">
                  {loading ? '验证中...' : '下一步'}
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-sm text-gray-600 bg-gray-50 p-3 rounded-lg">
                  密保问题：<span className="font-medium">{forgotQuestion}</span>
                </p>
                <input type="text" className="input-field" value={forgotAnswer}
                  onChange={e => setForgotAnswer(e.target.value)} placeholder="密保答案" />
                <input type="password" className="input-field" value={forgotNewPw}
                  onChange={e => setForgotNewPw(e.target.value)} placeholder="新密码（至少8位，含字母和数字）" />
                <button onClick={handleForgotReset} disabled={loading} className="btn-primary w-full">
                  {loading ? '重置中...' : '重置密码'}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
