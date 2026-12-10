import { usePathname } from 'expo-router';
import { useEffect } from 'react';
import { tourActions, tourSeen, type TourId } from './tourStore';

/** Screens with their own first-visit tour, by route. Home's is offered from Home itself. */
const ROUTES: Record<string, TourId> = {
  '/history': 'history',
  '/today': 'today',
  '/streak': 'streak',
  '/rankings': 'rankings',
  '/challenges': 'challenges',
  '/kudos': 'kudos',
  '/badges': 'badges',
  '/water': 'water',
  '/calories': 'calories',
  '/profile': 'profile',
  '/notifications': 'notifications',
};

/** Let the screen load and settle before the spotlight appears; give up after a while. */
const FIRST_TRY_MS = 900;
const RETRY_MS = 600;
const TRIES = 8;

/**
 * Starts a screen's spotlight tour the first time it is opened, once its controls have
 * appeared (a screen still loading keeps its tour for later). Leaving mid-tour cancels it
 * without marking it seen.
 */
export function ScreenTours() {
  const pathname = usePathname();
  const tour = ROUTES[pathname];

  useEffect(() => {
    if (!tour || tourSeen(tour)) return;
    let tries = 0;
    let timer = setTimeout(function attempt() {
      if (tourActions.startScreen(tour) || ++tries >= TRIES) return;
      timer = setTimeout(attempt, RETRY_MS);
    }, FIRST_TRY_MS);
    return () => {
      clearTimeout(timer);
      tourActions.cancelIf(tour);
    };
  }, [tour]);

  return null;
}
