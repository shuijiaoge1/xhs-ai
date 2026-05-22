import { useState, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../App';
import { api } from '../api';

export default function useAiAction() {
  const { setUser } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState('');
  const retryRef = useRef(null);
  const abortRef = useRef(null);
  const streamTextRef = useRef('');

  // Abort any in-flight request and clean up
  const abort = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
  }, []);

  const doApi = useCallback(async (action, onSuccess, opName) => {
    setError('');
    setLoading(opName);
    retryRef.current = { fn: () => doApi(action, onSuccess, opName), isStream: false };
    try {
      const data = await action();
      retryRef.current = null;
      onSuccess(data);
      api.getMe().then(d => setUser(d.user)).catch(err => console.error('getMe failed:', err));
    } catch (err) {
      if (err.code === 'NO_CREDITS') {
        retryRef.current = null;
        if (err.isGuest) setError('试用次数已用完，免费注册后继续使用');
        else navigate('/pricing');
      } else {
        setError(err.message || err.error || '请求失败');
      }
    } finally {
      setLoading('');
    }
  }, [setUser, navigate]);

  const doStreamApi = useCallback(async (streamCall, setter, opName, initialValue = '') => {
    setError('');
    setLoading(opName);
    setter(initialValue);
    streamTextRef.current = initialValue;

    const abortController = new AbortController();
    abortRef.current = abortController;

    retryRef.current = {
      fn: () => doStreamApi(streamCall, setter, opName, streamTextRef.current),
      isStream: true,
    };

    let timeoutId;
    let timedOut = false;
    const resetTimeout = () => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => {
        timedOut = true;
        abortController.abort();
        setError('生成超时（60秒无新内容），内容已保留，点击重试继续');
      }, 60000);
    };
    resetTimeout();

    try {
      await streamCall({
        onToken: (token) => {
          streamTextRef.current += token;
          setter(streamTextRef.current);
          resetTimeout();
        },
        signal: abortController.signal,
      });
      retryRef.current = null;
      abortRef.current = null;
      api.getMe().then(d => setUser(d.user)).catch(err => console.error('getMe failed:', err));
    } catch (err) {
      if (err.name === 'AbortError') {
        if (!timedOut) setError('连接中断，内容已保留，点击重试继续');
      } else if (err.code === 'NO_CREDITS') {
        retryRef.current = null;
        abortRef.current = null;
        if (err.isGuest) setError('试用次数已用完，免费注册后继续使用');
        else navigate('/pricing');
      } else if (err.message === 'Failed to fetch' || err.message?.includes('NetworkError')) {
        setError('网络连接中断，内容已保留，点击重试继续');
      } else {
        setError(err.message || err.error || '请求失败');
      }
    } finally {
      clearTimeout(timeoutId);
      abortRef.current = null;
      setLoading('');
    }
  }, [setUser, navigate]);

  const retry = useCallback(() => {
    if (retryRef.current) retryRef.current.fn();
  }, []);

  return { error, setError, loading, setLoading, doApi, doStreamApi, retry, retryRef, abort };
}
