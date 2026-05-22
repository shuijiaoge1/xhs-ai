import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';

const ToastContext = createContext(null);

const ICONS = {
  success: '✓',
  error: '✕',
  warning: '⚠',
  info: 'ℹ',
};

const COLORS = {
  success: 'bg-green-50 border-green-200 text-green-800',
  error: 'bg-red-50 border-red-200 text-red-800',
  warning: 'bg-amber-50 border-amber-200 text-amber-800',
  info: 'bg-blue-50 border-blue-200 text-blue-800',
};

let toastId = 0;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const add = useCallback((message, type = 'info', duration = 3000) => {
    const id = ++toastId;
    setToasts(prev => [...prev, { id, message, type, duration }]);
  }, []);

  const remove = useCallback((id) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  const toast = {
    success: (msg) => add(msg, 'success'),
    error: (msg) => add(msg, 'error', 5000),
    warning: (msg) => add(msg, 'warning', 4000),
    info: (msg) => add(msg, 'info'),
  };

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <ToastContainer toasts={toasts} onRemove={remove} />
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}

function ToastContainer({ toasts, onRemove }) {
  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col-reverse gap-2 max-w-sm w-full pointer-events-none">
      {toasts.map(t => (
        <ToastItem key={t.id} toast={t} onRemove={onRemove} />
      ))}
    </div>
  );
}

function ToastItem({ toast, onRemove }) {
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setExiting(true), toast.duration - 300);
    return () => clearTimeout(timer);
  }, [toast.duration]);

  useEffect(() => {
    if (!exiting) return;
    const timer = setTimeout(() => onRemove(toast.id), 300);
    return () => clearTimeout(timer);
  }, [exiting, onRemove, toast.id]);

  return (
    <div
      className={`pointer-events-auto border rounded-lg px-4 py-3 shadow-lg flex items-center gap-2.5 transition-all duration-300 ${
        exiting ? 'opacity-0 translate-x-4 scale-95' : 'opacity-100 translate-x-0'
      } ${COLORS[toast.type] || COLORS.info}`}
    >
      <span className="text-sm font-bold w-5 h-5 rounded-full flex items-center justify-center shrink-0"
        style={{ background: 'currentColor', color: '#fff', fontSize: '10px' }}>
        {ICONS[toast.type]}
      </span>
      <span className="text-sm flex-1 leading-snug">{toast.message}</span>
      <button
        onClick={() => setExiting(true)}
        className="text-current opacity-40 hover:opacity-80 shrink-0 text-sm leading-none"
      >
        ✕
      </button>
    </div>
  );
}
