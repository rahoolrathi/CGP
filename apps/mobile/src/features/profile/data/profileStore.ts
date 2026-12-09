import { useSyncExternalStore } from 'react';
import { profileRepository, type Profile, type ProfileDetails } from './index';

export interface ProfileState {
  profile: Profile | null;
  status: 'loading' | 'ready' | 'error';
}

let state: ProfileState = { profile: null, status: 'loading' };
const listeners = new Set<() => void>();

function set(patch: Partial<ProfileState>) {
  state = { ...state, ...patch };
  listeners.forEach((listener) => listener());
}

function patchProfile(patch: Partial<Profile>) {
  if (state.profile) set({ profile: { ...state.profile, ...patch } });
}

export const profileActions = {
  async load(force = false) {
    if (!force && state.status === 'ready') return;
    if (!state.profile) set({ status: 'loading' });
    try {
      set({ profile: await profileRepository.get(), status: 'ready' });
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

  /** Ends every session except this phone's. Returns how many were ended, or null on failure. */
  async signOutOtherDevices(): Promise<number | null> {
    const others = state.profile?.devices.filter((d) => !d.current) ?? [];
    try {
      for (const device of others) await profileRepository.removeDevice(device.id);
      patchProfile({ devices: state.profile?.devices.filter((d) => d.current) ?? [] });
      return others.length;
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
