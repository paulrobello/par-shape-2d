'use client';

import { useSyncExternalStore } from 'react';

const DARK_MEDIA_QUERY = '(prefers-color-scheme: dark)';

// ARC-009: bind the prefers-color-scheme media query as a useSyncExternalStore
// external store instead of reading it in a useEffect. The snapshot is a
// primitive boolean, so it is referentially stable and never loops.
function subscribeThemeChange(listener: () => void): () => void {
  const mediaQuery = window.matchMedia(DARK_MEDIA_QUERY);
  mediaQuery.addEventListener('change', listener);
  return () => mediaQuery.removeEventListener('change', listener);
}

function readThemeSnapshot(): boolean {
  return window.matchMedia(DARK_MEDIA_QUERY).matches;
}

function readServerSnapshot(): boolean {
  return false;
}

/**
 * Hook for detecting dark mode preferences.
 */
export const useDarkMode = (): boolean =>
  useSyncExternalStore(subscribeThemeChange, readThemeSnapshot, readServerSnapshot);
