import { getSession, useSession, type SessionEmployee } from '../auth/data/session';

/** The signed-in employee. */
export type CurrentEmployee = SessionEmployee;

/**
 * Only used if a screen renders in the moment between sign-out and the redirect to
 * Sign in, so screens never have to handle "no employee".
 */
const SIGNED_OUT: CurrentEmployee = {
  id: '00000000-0000-0000-0000-000000000000',
  employeeId: '',
  fullName: '',
  departmentName: '',
  email: '',
};

export function useCurrentEmployee(): CurrentEmployee {
  return useSession().employee ?? SIGNED_OUT;
}

/** Same as `useCurrentEmployee`, for code outside React (data sources, stores). */
export function getCurrentEmployee(): CurrentEmployee {
  return getSession().employee ?? SIGNED_OUT;
}

/**
 * A data source tied to the signed-in employee, built on first use and rebuilt when a
 * different employee signs in. Module-level repositories are created at import time, before
 * sign-in, so building them eagerly would capture the empty signed-out employee.
 */
export function perEmployee<T extends object>(create: () => T): T {
  let built: { id: string; value: T } | null = null;
  const current = (): T => {
    const id = getCurrentEmployee().id;
    if (built?.id !== id) built = { id, value: create() };
    return built.value;
  };
  return new Proxy({} as T, {
    get(_, key) {
      const value = current();
      const member: unknown = Reflect.get(value, key);
      return typeof member === 'function' ? member.bind(value) : member;
    },
  });
}
