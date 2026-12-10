import { useSyncExternalStore } from 'react';
import { profileRepository, type Profile, type ProfileDetails } from './index';
import { z } from 'zod';
import { apiRequest } from '../../../shared/api';
import { offlineCache } from '../../../shared/offlineCache';
import { onUserChange } from '../../../shared/userScope';

export interface ProfileState {
  profile: Profile | null;
  status: 'loading' | 'ready' | 'error';
}

const initialState: ProfileState = { profile: null, status: 'loading' };
let state: ProfileState = initialState;
const listeners = new Set<() => void>();

function set(patch: Partial<ProfileState>) {
  state = { ...state, ...patch };
  listeners.forEach((listener) => listener());
}

// Signed out or someone else signed in: forget this person's data.
onUserChange(() => {
  set(initialState);
});

function patchProfile(patch: Partial<Profile>) {
  if (state.profile) set({ profile: { ...state.profile, ...patch } });
}

export const profileActions = {
  async load(force = false) {
    if (!force && state.status === 'ready') return;
    // No network on a cold start: show what was last seen instead of a skeleton.
    if (!state.profile) {
      const cached = offlineCache.read<NonNullable<typeof state.profile>>('profile');
      set(cached ? { profile: cached } : { status: 'loading' });
    }
    try {
      const fresh = await profileRepository.get();
      offlineCache.write('profile', fresh);
      set({ profile: fresh, status: 'ready' });
    } catch {
      set({ status: state.profile ? 'ready' : 'error' });
    }
  },

  /** Returns false if the save failed; nothing changes on screen then. */
  async saveDetails(details: ProfileDetails): Promise<boolean> {
    try {
      patchProfile({ details: await profileRepository.saveDetails(details) });
      return true;
    } catch {
      return false;
    }
  },

  /**
   * Optimistic: the switch or stepper moves at once and rolls back if the server refuses.
   * Returns false when it rolled back, so the screen can say so.
   */
  async setSetting<K extends 'dailyGoal' | 'hideSteps'>(
    key: K,
    value: Profile['settings'][K],
  ): Promise<boolean> {
    const before = state.profile?.settings;
    if (!before) return false;
    patchProfile({ settings: { ...before, [key]: value } });
    try {
      const settings = await profileRepository.saveSettings({ [key]: value });
      patchProfile({ settings });
      if (key === 'hideSteps') void profileActions.load(true);
      return true;
    } catch {
      patchProfile({ settings: before });
      return false;
    }
  },

  /** Returns false if the upload failed; nothing changes on screen then. */
  async setPhoto(base64: string, contentType: string): Promise<boolean> {
    try {
      patchProfile({ photoUrl: await profileRepository.setPhoto(base64, contentType) });
      return true;
    } catch {
      return false;
    }
  },

  async removePhoto(): Promise<boolean> {
    const before = state.profile?.photoUrl ?? null;
    patchProfile({ photoUrl: null });
    try {
      await profileRepository.removePhoto();
      return true;
    } catch {
      patchProfile({ photoUrl: before });
      return false;
    }
  },

  async removeDevice(deviceId: string): Promise<boolean> {
    try {
      await profileRepository.removeDevice(deviceId);
      const devices = state.profile?.devices.filter((d) => d.id !== deviceId) ?? [];
      patchProfile({ devices });
      return true;
    } catch {
      return false;
    }
  },

  /**
   * Ends every session except this phone's, in one server call (sessions started after the
   * device list loaded end too). Returns how many ended, or null on failure.
   */
  async signOutOtherDevices(): Promise<number | null> {
    try {
      const { ended } = await apiRequest(
        'POST',
        '/auth/sign-out-others',
        z.object({ ended: z.number().int() }),
      );
      patchProfile({ devices: state.profile?.devices.filter((d) => d.current) ?? [] });
      return ended;
    } catch {
      return null;
    }
  },

  /** Forget everything on sign-out. */
  clear() {
    set({ profile: null, status: 'loading' });
  },
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export function useProfileState(): ProfileState {
  return useSyncExternalStore(subscribe, () => state);
}
