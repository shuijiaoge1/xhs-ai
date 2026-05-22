import React, { useState, useEffect } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../App';
import { api } from '../api';
import { useToast } from './Toast';
import RegistrationModal from './RegistrationModal';
import LoginModal from './LoginModal';

export default function Layout() {
  const { user, logout } = useAuth();
  const toast = useToast();
  const location = useLocation();
  const navigate = useNavigate();
  const [dueCount, setDueCount] = useState(0);
  const [showRegModal, setShowRegModal] = useState(false);
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('sidebarCollapsed') === '1');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(() => {
    const saved = localStorage.getItem('darkMode');
    return saved ? saved === '1' : window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem('darkMode', darkMode ? '1' : '0');
  }, [darkMode]);

  useEffect(() => { localStorage.setItem('sidebarCollapsed', collapsed ? '1' : '0'); }, [collapsed]);

  useEffect(() => {
    const check = () => {
      api.getDueSchedules().then(d => setDueCount(d.count || 0)).catch(err => console.error('API failed:', err));
    };
    check();
    const t = setInterval(check, 30000);
    return () => clearInterval(t);
  }, []);

  const navItems = [
    { to: '/', label: '工作台', icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" /></svg>
    )},
    { to: '/editor', label: 'AI 创作', icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
    )},
    { to: '/calendar', label: '内容日历', icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
    ), badge: dueCount },
    { to: '/persona', label: '人设管理', icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>
    )},
    { to: '/pricing', label: '会员中心', icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" /></svg>
    )},
  ];

  const isActive = (path) => location.pathname === path || (path !== '/' && location.pathname.startsWith(path));

  const mobileNavItems = [
    { to: '/', label: '工作台', icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" /></svg>
    )},
    { to: '/editor', label: '创作', icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
    )},
    { to: '/calendar', label: '日历', icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
    ), badge: dueCount },
    { to: '/persona', label: '人设', icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>
    )},
    { to: '/pricing', label: '会员', icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" /></svg>
    )},
  ];

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex flex-col transition-colors">
      {/* Mobile top bar */}
      <header className="md:hidden h-11 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 flex items-center px-3 flex-shrink-0">
        <button onClick={() => setMobileMenuOpen(true)} className="mr-2.5 p-1 -ml-1 text-gray-500 dark:text-gray-400">
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" /></svg>
        </button>
        <Link to="/" className="flex items-center gap-1.5">
          <svg className="w-5 h-5 text-xhs flex-shrink-0" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/>
          </svg>
          <span className="font-bold text-sm text-gray-900 dark:text-gray-100">灵墨AI</span>
        </Link>
        <div className="flex-1" />
        <button onClick={() => setDarkMode(!darkMode)} className="p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 mr-1" title={darkMode ? '切换亮色' : '切换暗色'}>
          {darkMode ? (
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" /></svg>
          ) : (
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" /></svg>
          )}
        </button>
        {user?.isGuest ? (
          <button onClick={() => setShowLoginModal(true)} className="text-xs text-xhs font-medium px-2 py-1">登录</button>
        ) : (
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-gray-400">{user?.plan === 'pro' ? '专业版' : user?.plan === 'enterprise' ? '企业版' : '免费版'}</span>
            <button onClick={logout} className="text-xs text-gray-400 px-1.5 py-0.5">退出</button>
          </div>
        )}
      </header>

      {/* Mobile slide-out menu */}
      {mobileMenuOpen && (
        <div className="md:hidden fixed inset-0 z-50">
          <div className="absolute inset-0 bg-black/40" onClick={() => setMobileMenuOpen(false)} />
          <aside className="absolute left-0 top-0 bottom-0 w-60 bg-white dark:bg-gray-800 shadow-xl flex flex-col animate-slide-in">
            <div className="h-11 flex items-center px-4 border-b border-gray-100 dark:border-gray-700">
              <span className="font-bold text-sm text-gray-900 dark:text-gray-100">导航菜单</span>
              <button onClick={() => setMobileMenuOpen(false)} className="ml-auto text-gray-400 hover:text-gray-600 p-1">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
            <nav className="flex-1 px-2 py-3 space-y-0.5 overflow-y-auto">
              {navItems.map(item => (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    isActive(item.to) ? 'bg-xhs/10 text-xhs' : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                  {item.badge > 0 && (
                    <span className="ml-auto bg-red-500 text-white text-[10px] min-w-[18px] h-[18px] flex items-center justify-center rounded-full px-1">
                      {item.badge}
                    </span>
                  )}
                </Link>
              ))}
            </nav>
            <div className="border-t border-gray-100 p-3">
              {user?.isGuest ? (
                <div className="flex gap-2">
                  <button onClick={() => { setMobileMenuOpen(false); setShowLoginModal(true); }} className="flex-1 text-sm border border-gray-300 text-gray-600 py-1.5 rounded-lg font-medium">登录</button>
                  <button onClick={() => { setMobileMenuOpen(false); setShowRegModal(true); }} className="flex-1 text-sm bg-xhs text-white py-1.5 rounded-lg font-medium">免费注册</button>
                </div>
              ) : (
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-xhs/10 text-xhs flex items-center justify-center text-sm font-bold">{(user?.name || 'U')[0]}</div>
                  <div>
                    <div className="text-sm font-medium">{user?.name}</div>
                    <div className="text-xs text-gray-400">{user?.plan === 'pro' ? '专业版会员' : user?.plan === 'enterprise' ? '企业版会员' : '免费版'}</div>
                  </div>
                </div>
              )}
            </div>
          </aside>
        </div>
      )}

      <div className="flex flex-1 min-h-0">
      {/* Desktop sidebar */}
      <aside className={`hidden md:flex bg-white dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700 flex-col flex-shrink-0 transition-all duration-200 ${collapsed ? 'w-16' : 'w-56'}`}>
        {/* Logo */}
        <div className="h-14 flex items-center px-4 border-b border-gray-100 dark:border-gray-700">
          <Link to="/" className="flex items-center gap-2.5">
            <svg className="w-7 h-7 text-xhs flex-shrink-0" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/>
            </svg>
            {!collapsed && <span className="font-bold text-base text-gray-900 dark:text-gray-100">灵墨AI</span>}
          </Link>
          {!collapsed && (
            <div className="ml-auto flex items-center gap-1">
              <button onClick={() => setDarkMode(!darkMode)} className="text-gray-300 hover:text-gray-500 p-0.5" title={darkMode ? '切换亮色' : '切换暗色'}>
                {darkMode ? (
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" /></svg>
                ) : (
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" /></svg>
                )}
              </button>
              <button onClick={() => setCollapsed(true)} className="text-gray-300 hover:text-gray-500">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 19l-7-7 7-7m8 14l-7-7 7-7" /></svg>
              </button>
            </div>
          )}
        </div>
        {collapsed && (
          <button onClick={() => setCollapsed(false)} className="h-10 flex items-center justify-center text-gray-300 hover:text-gray-500 border-b border-gray-100">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 5l7 7-7 7M5 5l7 7-7 7" /></svg>
          </button>
        )}

        {/* Nav */}
        <nav className="flex-1 px-2 py-3 space-y-1 overflow-y-auto">
          {navItems.map(item => (
            <Link
              key={item.to}
              to={item.to}
              className={`sidebar-link ${isActive(item.to) ? 'sidebar-link-active' : 'sidebar-link-inactive'} ${collapsed ? 'justify-center' : ''}`}
              title={collapsed ? item.label : undefined}
            >
              <span className="flex-shrink-0">{item.icon}</span>
              {!collapsed && <span className="flex-1">{item.label}</span>}
              {!collapsed && item.badge > 0 && (
                <span className="bg-red-500 text-white text-[10px] min-w-[18px] h-[18px] flex items-center justify-center rounded-full px-1">
                  {item.badge}
                </span>
              )}
              {collapsed && item.badge > 0 && (
                <span className="absolute top-0 right-0 w-2 h-2 bg-red-500 rounded-full" />
              )}
            </Link>
          ))}
        </nav>

        {/* User section */}
        <div className={`border-t border-gray-100 p-3 ${collapsed ? 'text-center' : ''}`}>
          {!collapsed ? (
            <>
              {user?.isGuest ? (
                // Guest user — prompt to login or register
                <div className="mb-2">
                  <div className="flex items-center gap-2.5 mb-2">
                    <div className="w-8 h-8 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center text-sm font-bold flex-shrink-0">
                      👤
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium truncate">游客用户</div>
                      <div className="text-xs text-amber-500">数据不会保存</div>
                    </div>
                  </div>
                  <div className="flex gap-1.5">
                    <button onClick={() => setShowLoginModal(true)} className="flex-1 text-xs border border-gray-300 text-gray-600 px-2 py-1.5 rounded-lg font-medium hover:bg-gray-50">
                      登录
                    </button>
                    <button onClick={() => setShowRegModal(true)} className="flex-1 text-xs bg-xhs text-white px-2 py-1.5 rounded-lg font-medium hover:bg-xhs-dark">
                      免费注册
                    </button>
                  </div>
                </div>
              ) : (
                // Logged-in user
                <>
                  <div className="flex items-center gap-2.5 mb-2">
                    <div className="w-8 h-8 rounded-full bg-xhs/10 text-xhs flex items-center justify-center text-sm font-bold flex-shrink-0">
                      {(user?.name || 'U')[0]}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium truncate">{user?.name}</div>
                      <div className="text-xs text-gray-400">
                        {user?.plan === 'pro' ? '专业版会员' : user?.plan === 'enterprise' ? '企业版会员' : '免费版'}
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-1">
                    {user?.plan === 'free' && (
                      <button
                        onClick={() => navigate('/pricing')}
                        className="flex-1 text-xs bg-xhs/10 text-xhs px-2 py-1.5 rounded-lg font-medium hover:bg-xhs/20"
                      >
                        升级会员
                      </button>
                    )}
                    <button
                      onClick={() => {
                        const token = localStorage.getItem('token');
                        if (token) {
                          navigator.clipboard.writeText(token).then(() => toast.success('Token已复制！粘贴到Chrome插件中即可')).catch(() => toast.error('复制失败，请手动复制：\n' + token));
                        }
                      }}
                      className="flex-1 text-xs text-gray-400 hover:text-gray-600 px-2 py-1.5 rounded-lg hover:bg-gray-100"
                      title="复制Token用于Chrome插件"
                    >
                      复制Token
                    </button>
                    <button onClick={() => { if (window.confirm('确定退出登录吗？')) logout(); }} className="flex-1 text-xs text-gray-400 hover:text-gray-600 px-2 py-1.5 rounded-lg hover:bg-gray-100">
                      退出
                    </button>
                  </div>
                </>
              )}
            </>
          ) : (
            <button onClick={() => user?.isGuest ? setShowLoginModal(true) : logout()} className="text-gray-400 hover:text-gray-600" title={user?.isGuest ? '登录' : '退出'}>
              <svg className="w-5 h-5 mx-auto" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" /></svg>
            </button>
          )}
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 min-w-0 overflow-y-auto">
        <div className="max-w-6xl mx-auto px-3 md:px-5 py-3 md:py-5 pb-20 md:pb-5">
          <Outlet />
        </div>
      </main>
      </div>

      {/* Mobile bottom tab bar */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700 flex items-center justify-around h-14 z-40 safe-bottom">
        {mobileNavItems.map(item => (
          <Link
            key={item.to}
            to={item.to}
            className={`relative flex flex-col items-center justify-center h-full flex-1 transition-colors ${
              isActive(item.to) ? 'text-xhs' : 'text-gray-400'
            }`}
          >
            {item.icon}
            <span className="text-[10px] mt-0.5 font-medium">{item.label}</span>
            {item.badge > 0 && (
              <span className="absolute top-1 right-1/3 bg-red-500 text-white text-[9px] min-w-[16px] h-[16px] flex items-center justify-center rounded-full px-1">
                {item.badge}
              </span>
            )}
          </Link>
        ))}
      </nav>

      {showRegModal && (
        <RegistrationModal
          onClose={() => setShowRegModal(false)}
          onSwitchToLogin={() => setTimeout(() => setShowLoginModal(true), 100)}
        />
      )}
      {showLoginModal && (
        <LoginModal
          onClose={() => setShowLoginModal(false)}
          onSwitchToRegister={() => {
            setShowLoginModal(false);
            setTimeout(() => setShowRegModal(true), 100);
          }}
        />
      )}
    </div>
  );
}
