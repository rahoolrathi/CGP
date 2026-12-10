import { palette } from '@cgb/ui-tokens';
import { useSyncExternalStore, type ComponentRef } from 'react';
import type { View } from 'react-native';
import { preferences } from '../../shared/storage';
import type { IconName } from '../../shared/ui/Icon';

/** A mounted native view the tour can measure. */
export type TourNode = ComponentRef<typeof View>;

export interface TourStep {
  /** Also the i18n key: tour.steps.<id>.title / .body */
  id: string;
  icon: IconName;
  tint: string;
  ink: string;
  /** Spotlight drawn as a circle (round controls) rather than a rounded rectangle. */
  round?: boolean;
}

const maroon = { tint: palette.maroon100, ink: palette.maroon500 };
const gold = { tint: palette.gold100, ink: palette.gold700 };
const water = { tint: palette.water100, ink: palette.water500 };
const ember = { tint: palette.ember100, ink: palette.ember500 };
const grey = { tint: palette.neutral100, ink: palette.neutral700 };
const rose = { tint: '#FDEBEF', ink: '#C2416A' };

/** Every guided tour: Home on first launch, the rest on a screen's first visit. */
export const TOURS = {
  home: [
    { id: 'home.ring', icon: 'timer', ...maroon },
    { id: 'home.rank', icon: 'trophy', ...gold },
    { id: 'home.water', icon: 'droplet', ...water, round: true },
    { id: 'home.kudos', icon: 'heart', ...maroon, round: true },
    { id: 'home.menu', icon: 'menu', ...grey, round: true },
  ],
  history: [
    { id: 'history.streak', icon: 'flame', ...ember },
    { id: 'history.calendar', icon: 'calendar', ...maroon },
    { id: 'history.chart', icon: 'activity', ...maroon },
  ],
  today: [
    { id: 'today.hero', icon: 'footprints', ...maroon },
    { id: 'today.hours', icon: 'activity', ...maroon },
  ],
  streak: [
    { id: 'streak.hero', icon: 'flame', ...ember },
    { id: 'streak.rewards', icon: 'coins', ...gold },
  ],
  rankings: [
    { id: 'rankings.scope', icon: 'users', ...gold },
    { id: 'rankings.periods', icon: 'calendar', ...gold },
  ],
  challenges: [{ id: 'challenges.filters', icon: 'flag', ...maroon }],
  kudos: [
    { id: 'kudos.filters', icon: 'heart', ...rose },
    { id: 'kudos.compose', icon: 'pencil', ...rose, round: true },
  ],
  badges: [
    { id: 'badges.filters', icon: 'award', ...gold },
    { id: 'badges.list', icon: 'award', ...gold },
  ],
  water: [
    { id: 'water.hero', icon: 'droplet', ...water },
    { id: 'water.quick', icon: 'plus', ...water },
  ],
  calories: [
    { id: 'calories.hero', icon: 'flame', ...ember },
    { id: 'calories.quick', icon: 'plus', ...ember },
  ],
  profile: [
    { id: 'profile.identity', icon: 'user', ...maroon },
    { id: 'profile.stats', icon: 'activity', ...maroon },
  ],
  notifications: [
    { id: 'notifications.settings', icon: 'settings', ...grey, round: true },
    { id: 'notifications.filters', icon: 'bell', ...grey },
  ],
} satisfies Record<string, TourStep[]>;

export type TourId = keyof typeof TOURS;

export type TourPhase = 'idle' | 'welcome' | 'tour';

interface TourState {
  tour: TourId;
  phase: TourPhase;
  step: number;
}

let state: TourState = { tour: 'home', phase: 'idle', step: 0 };
const listeners = new Set<() => void>();

function set(next: TourState) {
  state = next;
  listeners.forEach((l) => l());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export function useTourState(): TourState {
  return useSyncExternalStore(subscribe, () => state);
}

export const stepsOf = (tour: TourId): readonly TourStep[] => TOURS[tour];

/** Views the tour can spotlight, registered through `tourRef`. */
const targets = new Map<string, TourNode>();
const refs = new Map<string, (node: TourNode | null) => void>();

/** Stable callback ref that lets the tour find and measure a control. */
export function tourRef(id: string): (node: TourNode | null) => void {
  let ref = refs.get(id);
  if (!ref) {
    ref = (node) => {
      if (node) targets.set(id, node);
      else targets.delete(id);
    };
    refs.set(id, ref);
  }
  return ref;
}

export interface Frame {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Where a target sits on screen right now, or null when it is not mounted. */
export function measureTarget(id: string): Promise<Frame | null> {
  const node = targets.get(id);
  if (!node) return Promise.resolve(null);
  return new Promise((resolve) =>
    node.measureInWindow((x, y, width, height) =>
      resolve(width > 0 && height > 0 ? { x, y, width, height } : null),
    ),
  );
}

/** The part of a ScrollView the tour needs to bring a control into view. */
interface Scroller {
  scrollTo(options: { y: number; animated?: boolean }): void;
  getInnerViewRef?: () => unknown;
  getInnerViewNode?: () => unknown;
}

const scrollers = new Map<TourId, Scroller>();
const scrollRefs = new Map<TourId, (node: Scroller | null) => void>();

/** Ref for a screen's main ScrollView, so its tour can scroll a control into view first. */
export function tourScrollRef(tour: TourId): (node: Scroller | null) => void {
  let ref = scrollRefs.get(tour);
  if (!ref) {
    ref = (node) => {
      if (node) scrollers.set(tour, node);
      else scrollers.delete(tour);
    };
    scrollRefs.set(tour, ref);
  }
  return ref;
}

/** Screens the tour scrolled; they go back to the top when the tour ends. */
const scrolled = new Set<TourId>();

function scrollBack(tour: TourId) {
  if (!scrolled.delete(tour)) return;
  scrollers.get(tour)?.scrollTo({ y: 0, animated: true });
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Measures a control and, when it is hidden under the header or tab bar, scrolls the screen
 * so it sits just below the top of the visible band, then measures again.
 */
export async function revealTarget(
  id: string,
  band: { top: number; bottom: number },
  animated: boolean,
): Promise<Frame | null> {
  const frame = await measureTarget(id);
  if (!frame) return null;
  const visible = frame.y >= band.top && frame.y + frame.height <= band.bottom;
  const scroller = scrollers.get(state.tour);
  const node = targets.get(id);
  if (visible || !scroller || !node) return frame;
  const inner = (scroller.getInnerViewRef?.() ?? scroller.getInnerViewNode?.()) as
    Parameters<TourNode['measureLayout']>[0] | undefined;
  if (!inner) return frame;
  const offset = await new Promise<number | null>((resolve) => {
    try {
      node.measureLayout(
        inner,
        (_x, y) => resolve(y),
        () => resolve(null),
      );
    } catch {
      resolve(null);
    }
  });
  if (offset === null) return frame;
  // A control near the top of the page (Home's menu) cannot sit lower than it already does:
  // scrolling it would only push it under the status bar.
  const y = offset < band.top ? 0 : Math.max(0, offset - 24);
  if (y === 0 && frame.y >= 0) return frame;
  scrolled.add(state.tour);
  scroller.scrollTo({ y, animated });
  await wait(animated ? 420 : 60);
  return measureTarget(id);
}

const seenList = () => new Set((preferences.get('toursSeen') ?? '').split(',').filter(Boolean));

/** Whether this tour has been finished or skipped on this install. */
export function tourSeen(tour: TourId): boolean {
  if (tour === 'home' && preferences.get('tourSeen')) return true;
  return seenList().has(tour);
}

function finish() {
  const seen = seenList();
  seen.add(state.tour);
  preferences.set('toursSeen', [...seen].join(','));
  if (state.tour === 'home') preferences.set('tourSeen', '1');
  scrollBack(state.tour);
  set({ tour: state.tour, phase: 'idle', step: 0 });
}

export const tourActions = {
  /** Offer the Home tour once, the first time Home opens after install. */
  offerOnce() {
    if (state.phase !== 'idle' || tourSeen('home')) return;
    set({ tour: 'home', phase: 'welcome', step: 0 });
  },
  /** Start a screen's tour on its first visit, once its controls are on screen. */
  startScreen(tour: TourId): boolean {
    if (state.phase !== 'idle' || tourSeen(tour)) return false;
    if (!stepsOf(tour).some((s) => targets.has(s.id))) return false;
    set({ tour, phase: 'tour', step: 0 });
    return true;
  },
  start: () => set({ tour: state.tour, phase: 'tour', step: 0 }),
  next() {
    if (state.step >= stepsOf(state.tour).length - 1) finish();
    else set({ ...state, step: state.step + 1 });
  },
  skip: finish,
  /** The person left that screen mid-tour: close it without marking it seen. */
  cancelIf(tour: TourId) {
    if (state.tour === tour && state.phase !== 'idle') {
      scrollBack(tour);
      set({ tour, phase: 'idle', step: 0 });
    }
  },
};
