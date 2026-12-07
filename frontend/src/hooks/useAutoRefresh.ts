import { useEffect, useRef } from 'react';
import { hasValidSession } from '../auth/authService';

/**
 * Periodically runs `loadFn` while the browser tab is visible and re-runs
 * immediately when the tab/window regains focus.
 */
export function useAutoRefresh(
  loadFn: () => Promise<void> | void,
  intervalMs = 5000
): void {
  const fnRef = useRef(loadFn);
  const inFlightRef = useRef(false);

  useEffect(() => {
    fnRef.current = loadFn;
  }, [loadFn]);

  useEffect(() => {
    const run = async () => {
      if (document.visibilityState !== 'visible') return;
      if (!hasValidSession()) return;
      if (inFlightRef.current) return;

      inFlightRef.current = true;
      try {
        await fnRef.current();
      } finally {
        inFlightRef.current = false;
      }
    };

    void run();

    const timer = window.setInterval(() => {
      void run();
    }, intervalMs);

    const onFocusOrVisible = () => {
      if (document.visibilityState === 'visible') {
        void run();
      }
    };

    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
    };
  }, [intervalMs]);
}
