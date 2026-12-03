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
