import { useState, useEffect, useRef, useCallback } from 'react';

/**
 * Auto-save input fields to localStorage, restore on return.
 * @param {string} key unique key for this field (e.g. 'editor-note-topic')
 * @param {string} value current value
 * @returns {{ restored: boolean, dismissRestore: () => void, clearSaved: () => void }}
 */
export default function useAutoSave(key, value) {
  const storageKey = `autosave_${key}`;
  const [restored, setRestored] = useState(false);
  const timerRef = useRef(null);
  const savedRef = useRef(null);

  // Check for saved data on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const data = JSON.parse(saved);
        if (data.value && Date.now() - data.ts < 7 * 24 * 3600 * 1000) {
          savedRef.current = data.value;
        }
      }
    } catch {}
  }, [storageKey]);

  // Debounced save on value change
  useEffect(() => {
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      if (value) {
        try {
          localStorage.setItem(storageKey, JSON.stringify({ value, ts: Date.now() }));
        } catch {}
      }
    }, 800);
    return () => clearTimeout(timerRef.current);
  }, [value, storageKey]);

  const dismissRestore = useCallback(() => {
    savedRef.current = null;
    setRestored(false);
  }, []);

  const clearSaved = useCallback(() => {
    try { localStorage.removeItem(storageKey); } catch {}
    savedRef.current = null;
  }, [storageKey]);

  return { savedValue: savedRef.current, restored, setRestored, dismissRestore, clearSaved };
}
