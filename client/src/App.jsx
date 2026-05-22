import React, { useState, useEffect, createContext, useContext } from 'react';
import { Routes, Route, Link } from 'react-router-dom';
import { api } from './api';
import { ToastProvider } from './components/Toast';
import Layout from './components/Layout';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import Editor from './pages/Editor';
import Pricing from './pages/Pricing';
import Persona from './pages/Persona';
import Calendar from './pages/Calendar';
import Admin from './pages/Admin';

export const AuthContext = createContext(null);

function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [guestLimit, setGuestLimit] = useState(false);

  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const token = localStorage.getItem('token');
    const doGuest = () => api.guest().then(data => {
      localStorage.setItem('token', data.token);
      setUser(data.user);
    }).catch(err => {
      if (err.code === 'GUEST_LIMIT') setGuestLimit(true);
      else setErrorMsg(err.message || err.error || '网络异常，请刷新重试');
    });

    if (token) {
      api.getMe()
        .then(data => setUser(data.user))
        .catch(() => {
          localStorage.removeItem('token');
          doGuest();
        })
        .finally(() => setLoading(false));
    } else {
      doGuest().finally(() => setLoading(false));
    }
  }, []);

  const login = (token, user) => {
    localStorage.setItem('token', token);
    setUser(user);
  };

  const logout = () => {
    localStorage.removeItem('token');
    // After logout, create new guest session
    api.guest().then(data => {
      localStorage.setItem('token', data.token);
      setUser(data.user);
    }).catch(err => {
      if (err.code === 'GUEST_LIMIT') {
        setGuestLimit(true);
      } else {
        // Network error — keep trying with a fresh guest, don't null out user
        setUser(null);
      }
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin w-8 h-8 border-4 border-xhs border-t-transparent rounded-full"></div>
      </div>
    );
  }

  if (guestLimit) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
        <div className="w-full max-w-md text-center">
          <div className="text-5xl mb-4">🎉</div>
          <h2 className="text-xl font-bold mb-2">试用次数已达上限</h2>
          <p className="text-gray-500 mb-6">今日游客试用已用完，免费注册即可继续使用 AI 创作</p>
          <div className="space-y-3">
            <Link to="/register" className="block w-full btn-primary text-center">
              免费注册，继续使用
            </Link>
            <Link to="/login" className="block w-full text-sm text-gray-400 hover:text-gray-600">
              已有账号？去登录
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
        <div className="w-full max-w-md text-center">
          <div className="text-5xl mb-4">🔌</div>
          <h2 className="text-xl font-bold mb-2">连接失败</h2>
          <p className="text-gray-500 mb-6">{errorMsg || '无法连接到服务器，请检查网络后刷新页面'}</p>
          <button onClick={() => { setErrorMsg(''); window.location.reload(); }} className="btn-primary">
            重新加载
          </button>
        </div>
      </div>
    );
  }

  return (
    <AuthContext.Provider value={{ user, login, logout, setUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}

function OfflineBanner() {
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const go = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', go);
    window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', go); window.removeEventListener('offline', off); };
  }, []);
  if (online) return null;
  return (
    <div className="fixed top-0 left-0 right-0 bg-red-500 text-white text-center text-sm py-2 z-50">
      网络连接已断开，请检查网络后刷新页面
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <OfflineBanner />
        <Routes>
          <Route path="/admin" element={<Admin />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/" element={<Layout />}>
            <Route index element={<Dashboard />} />
            <Route path="editor" element={<Editor />} />
            <Route path="pricing" element={<Pricing />} />
            <Route path="persona" element={<Persona />} />
            <Route path="calendar" element={<Calendar />} />
            <Route path="*" element={
              <div className="max-w-md mx-auto text-center py-20">
                <div className="text-6xl mb-4">🔍</div>
                <h2 className="text-xl font-bold mb-2">页面未找到</h2>
                <p className="text-gray-500 mb-6">你访问的页面不存在</p>
                <Link to="/" className="btn-primary">返回首页</Link>
              </div>
            } />
          </Route>
        </Routes>
      </ToastProvider>
    </AuthProvider>
  );
}
