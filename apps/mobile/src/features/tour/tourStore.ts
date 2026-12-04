import { useSyncExternalStore, type ComponentRef } from 'react';
import type { View } from 'react-native';
import { preferences } from '../../shared/storage';

/** A mounted native view the tour can measure. */
export type TourNode = ComponentRef<typeof View>;

/** The Home controls the first-launch tour points at, in order. */
export const TOUR_STEPS = ['ring', 'rank', 'water', 'kudos', 'menu'] as const;
export type TourStepId = (typeof TOUR_STEPS)[number];

export type TourPhase = 'idle' | 'welcome' | 'tour';

interface TourState {
  phase: TourPhase;
  step: number;
}

let state: TourState = { phase: 'idle', step: 0 };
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

/** Views the tour can spotlight, registered through `tourRef`. */
const targets = new Map<TourStepId, TourNode>();
const refs = new Map<TourStepId, (node: TourNode | null) => void>();

/** Stable callback ref that lets the tour find and measure a control. */
export function tourRef(id: TourStepId): (node: TourNode | null) => void {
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
export function measureTarget(id: TourStepId): Promise<Frame | null> {
  const node = targets.get(id);
  if (!node) return Promise.resolve(null);
  return new Promise((resolve) =>
    node.measureInWindow((x, y, width, height) =>
      resolve(width > 0 && height > 0 ? { x, y, width, height } : null),
    ),
  );
}

function finish() {
  preferences.set('tourSeen', '1');
  set({ phase: 'idle', step: 0 });
}

export const tourActions = {
  /** Offer the tour once, the first time Home opens after install. */
  offerOnce() {
    if (state.phase !== 'idle' || preferences.get('tourSeen')) return;
    set({ phase: 'welcome', step: 0 });
  },
  start: () => set({ phase: 'tour', step: 0 }),
  next() {
    if (state.step >= TOUR_STEPS.length - 1) finish();
    else set({ phase: 'tour', step: state.step + 1 });
  },
  skip: finish,
};
