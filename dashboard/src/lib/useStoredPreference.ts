'use client';

import { useState, useSyncExternalStore } from 'react';

// Hydration is a one-time transition, so there are no external changes to subscribe to.
const subscribe = () => () => {};

export function useStoredPreference(key: string, fallback: string) {
  const hydrated = useSyncExternalStore(subscribe, () => true, () => false);
  const [value, setValue] = useState(() => {
    try {
      return typeof window === 'undefined' ? fallback : localStorage.getItem(key) ?? fallback;
    } catch {
      return fallback;
    }
  });

  function save(next: string) {
    setValue(next);
    try {
      localStorage.setItem(key, next);
    } catch {
      // Keep the in-memory preference when the browser blocks storage.
    }
  }

  return [hydrated ? value : null, save] as const;
}
