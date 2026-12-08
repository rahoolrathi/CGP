import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { BackHandler } from 'react-native';
import { addDays } from '../dates';

/** How far back a day can be opened; the server keeps the same limit. */
export const HISTORY_DAYS = 366;

/**
 * Which day a tracker screen (water, calories) shows. Starts on today; arrows and the history
 * card move it. Back (header or Android) returns to today first, and leaving the screen resets it.
 */
export function useDayBrowser(today: string | undefined) {
  // null means "today", so the screen follows the date when midnight passes.
  const [picked, setPicked] = useState<string | null>(null);
  const date = picked ?? today ?? null;
  const isToday = picked === null || picked === today;
  const oldest = today ? addDays(today, -HISTORY_DAYS) : null;

  const goTo = useCallback(
    (next: string) => {
      if (!today || next > today || (oldest && next < oldest)) return;
      setPicked(next === today ? null : next);
    },
    [today, oldest],
  );
  const backToToday = useCallback(() => setPicked(null), []);

  /** Returns true when it only went back to today, so the caller should stay on the screen. */
  const handleBack = useCallback(() => {
    if (isToday) return false;
    setPicked(null);
    return true;
  }, [isToday]);

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', handleBack);
      return () => sub.remove();
    }, [handleBack]),
  );

  // Coming back to the screen later always starts on today.
  useFocusEffect(useCallback(() => () => setPicked(null), []));

  return {
    date,
    isToday,
    canGoBack: !!date && !!oldest && date > oldest,
    canGoForward: !isToday,
    goTo,
    step: (by: number) => date && goTo(addDays(date, by)),
    backToToday,
    handleBack,
  };
}

type Remote<T> = {
  data: T | null;
  status: 'idle' | 'loading' | 'ready' | 'error';
  retry: () => void;
};

/**
 * Loads `key` with `load` and keeps each answer, so stepping back and forth is instant.
 * Pass null to load nothing. `load` must be stable (module-level or memoised).
 */
export function useCachedLoad<T>(key: string | null, load: (key: string) => Promise<T>): Remote<T> {
  const [cache, setCache] = useState<Record<string, T>>({});
  const [failed, setFailed] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const has = key !== null && key in cache;

  useEffect(() => {
    if (!key || has) return;
    let live = true;
    load(key).then(
      (value) => {
        if (live) setCache((c) => ({ ...c, [key]: value }));
      },
      () => {
        if (live) setFailed(key);
      },
    );
    return () => {
      live = false;
    };
  }, [key, has, load, attempt]);

  if (!key) return { data: null, status: 'idle', retry: () => undefined };
  const data = has ? (cache[key] as T) : null;
  return {
    data,
    status: has ? 'ready' : failed === key ? 'error' : 'loading',
    retry: () => {
      setFailed(null);
      setAttempt((n) => n + 1);
    },
  };
}
