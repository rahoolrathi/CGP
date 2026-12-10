import { createMMKV } from 'react-native-mmkv';
import { getCurrentEmployee } from '../features/identity/currentEmployee';
import { onUserChange } from './userScope';

/**
 * The last values each screen showed, kept on the phone so Home opens with real numbers when
 * there is no network. Scoped to the signed-in employee and wiped on sign-out or a change of
 * person. Holds only what the person already saw (no tokens, no passwords).
 */
const store = createMMKV({ id: 'cgb-offline' });

type CacheName =
  | 'profile'
  | 'historySummary'
  | 'historyDays'
  | 'water'
  | 'waterQueue'
  | 'calories'
  | 'myRank'
  | 'departmentRank'
  | 'lastSync';

const keyOf = (name: CacheName) => {
  const id = getCurrentEmployee().id;
  return id && !id.startsWith('00000000-') ? `${id}:${name}` : null;
};

export const offlineCache = {
  read<T>(name: CacheName): T | null {
    const key = keyOf(name);
    const raw = key ? store.getString(key) : undefined;
    if (!raw) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  },
  write(name: CacheName, value: unknown): void {
    const key = keyOf(name);
    if (!key) return;
    try {
      store.set(key, JSON.stringify(value));
    } catch {
      // A full or broken cache only costs the offline view; never the live one.
    }
  },
  remove(name: CacheName): void {
    const key = keyOf(name);
    if (key) store.remove(key);
  },
};

onUserChange(() => store.clearAll());
